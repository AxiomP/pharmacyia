import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  getSubscription,
  getPayment,
  mapMPStatusToInternal,
  mapPaymentStatus,
  validateWebhookSignature,
  MPWebhookPayload,
} from '@/lib/mercadopago'
import { calculateSubscriptionEndDate } from '@/lib/subscription'
import type { Database } from '@/lib/database.types'

type SubscriptionUpdate = Database['public']['Tables']['subscriptions']['Update']
type PharmacyUpdate = Database['public']['Tables']['pharmacies']['Update']
type PaymentUpdate = Database['public']['Tables']['payments']['Update']
type PaymentInsert = Database['public']['Tables']['payments']['Insert']

// Gerar ID de rastreamento para logs
function generateTraceId(): string {
  return `wh_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`
}

// Logger estruturado para webhooks
function logWebhook(traceId: string, level: 'info' | 'warn' | 'error', message: string, data?: Record<string, unknown>) {
  const timestamp = new Date().toISOString()
  const logData = { timestamp, traceId, level, message, ...data }

  if (level === 'error') {
    console.error('[Webhook]', JSON.stringify(logData))
  } else if (level === 'warn') {
    console.warn('[Webhook]', JSON.stringify(logData))
  } else {
    console.log('[Webhook]', JSON.stringify(logData))
  }
}

// POST - Receber webhooks do Mercado Pago
export async function POST(request: NextRequest) {
  const traceId = generateTraceId()
  const startTime = Date.now()

  try {
    const body = await request.text()
    const signature = request.headers.get('x-signature')
    const requestId = request.headers.get('x-request-id')

    // Parse payload antes de validar (precisamos do data.id)
    let payload: MPWebhookPayload
    try {
      payload = JSON.parse(body)
    } catch {
      logWebhook(traceId, 'error', 'JSON inválido no payload')
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    logWebhook(traceId, 'info', 'Webhook recebido', {
      type: payload.type,
      action: payload.action,
      dataId: payload.data?.id,
      requestId,
    })

    // Validar assinatura do webhook (usando data.id)
    if (!validateWebhookSignature(payload.data?.id || '', signature, requestId)) {
      logWebhook(traceId, 'error', 'Assinatura inválida', { signature: signature?.substring(0, 20) })
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    // Verificar se payload tem estrutura esperada
    if (!payload.data?.id || !payload.type) {
      logWebhook(traceId, 'warn', 'Payload incompleto', { payload })
      return NextResponse.json({ received: true, warning: 'Incomplete payload' })
    }

    // Processar baseado no tipo de evento
    switch (payload.type) {
      case 'subscription_preapproval':
        await handleSubscriptionUpdate(payload.data.id, traceId)
        break

      case 'subscription_authorized_payment':
      case 'payment':
        await handlePayment(payload.data.id, traceId)
        break

      default:
        logWebhook(traceId, 'info', 'Tipo de webhook não tratado', { type: payload.type })
    }

    const duration = Date.now() - startTime
    logWebhook(traceId, 'info', 'Webhook processado com sucesso', { durationMs: duration })

    return NextResponse.json({ received: true, traceId })
  } catch (error) {
    const duration = Date.now() - startTime
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    const isTimeout = errorMessage.includes('Timeout')

    logWebhook(traceId, 'error', 'Erro ao processar webhook', {
      error: errorMessage,
      durationMs: duration,
      isTimeout,
    })

    // Para erros críticos (timeout, conexão), retornar 500 para MP reenviar
    if (isTimeout || errorMessage.includes('fetch') || errorMessage.includes('network')) {
      return NextResponse.json(
        { error: 'Processing failed', traceId },
        { status: 500 }
      )
    }

    // Para erros de processamento não-críticos, retornar 200
    return NextResponse.json({ received: true, error: 'Processing error', traceId })
  }
}

async function handleSubscriptionUpdate(subscriptionId: string, traceId: string) {
  const supabase = createAdminClient()

  // Verificar idempotência: checar se esta assinatura já foi processada
  const { data: existingSub } = await supabase
    .from('subscriptions')
    .select('id, status')
    .eq('mp_subscription_id', subscriptionId)
    .single()

  // Buscar assinatura no Mercado Pago
  const mpSubscription = await getSubscription(subscriptionId)

  if (!mpSubscription.external_reference) {
    logWebhook(traceId, 'warn', 'Assinatura sem external_reference', { subscriptionId })
    return
  }

  const pharmacyId = mpSubscription.external_reference
  const internalStatus = mapMPStatusToInternal(mpSubscription.status || 'pending')

  // Verificar idempotência: se já processada com mesmo status, pular
  if (existingSub && existingSub.status === internalStatus) {
    logWebhook(traceId, 'info', 'Assinatura já processada com mesmo status', {
      subscriptionId,
      status: internalStatus,
    })
    return
  }

  logWebhook(traceId, 'info', 'Processando atualização de assinatura', {
    subscriptionId,
    pharmacyId,
    mpStatus: mpSubscription.status,
    internalStatus,
  })

  // Atualizar assinatura no banco
  const subscriptionUpdateData: SubscriptionUpdate = {
    status: internalStatus,
    mp_subscription_id: subscriptionId,
  }
  await supabase
    .from('subscriptions')
    .update(subscriptionUpdateData as never)
    .eq('pharmacy_id', pharmacyId)

  // Se a assinatura foi autorizada, atualizar a farmácia
  if (internalStatus === 'active') {
    const now = new Date()
    const endDate = calculateSubscriptionEndDate(now)

    // Extrair o plano do campo reason ou auto_recurring
    let planId = 'basic'
    if (mpSubscription.reason?.toLowerCase().includes('pharmacy.ai') ||
        mpSubscription.reason?.toLowerCase().includes('premium')) {
      planId = 'premium'
    }

    const pharmacyActivateData: PharmacyUpdate = {
      status: 'active',
      subscription_plan: planId,
      subscription_starts_at: now.toISOString(),
      subscription_ends_at: endDate.toISOString(),
    }
    await supabase
      .from('pharmacies')
      .update(pharmacyActivateData as never)
      .eq('id', pharmacyId)

    logWebhook(traceId, 'info', 'Farmácia ativada', { pharmacyId, planId })
  }

  // Se a assinatura foi cancelada
  if (internalStatus === 'cancelled') {
    const subscriptionCancelData: SubscriptionUpdate = {
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
    }
    await supabase
      .from('subscriptions')
      .update(subscriptionCancelData as never)
      .eq('pharmacy_id', pharmacyId)
      .eq('mp_subscription_id', subscriptionId)

    logWebhook(traceId, 'info', 'Assinatura cancelada', { subscriptionId })
  }
}

async function handlePayment(paymentId: string, traceId: string) {
  const supabase = createAdminClient()

  // Verificar idempotência: checar se pagamento já foi processado
  const { data: existingPayment } = await supabase
    .from('payments')
    .select('id, status')
    .eq('external_payment_id', paymentId)
    .single()

  // Buscar pagamento no Mercado Pago
  const mpPayment = await getPayment(paymentId)

  if (!mpPayment.external_reference) {
    logWebhook(traceId, 'warn', 'Pagamento sem external_reference', { paymentId })
    return
  }

  const pharmacyId = mpPayment.external_reference
  const paymentStatus = mapPaymentStatus(mpPayment.status || 'pending')

  // Verificar idempotência: se já processado com mesmo status, pular
  if (existingPayment && existingPayment.status === paymentStatus) {
    logWebhook(traceId, 'info', 'Pagamento já processado com mesmo status', {
      paymentId,
      status: paymentStatus,
    })
    return
  }

  logWebhook(traceId, 'info', 'Processando pagamento', {
    paymentId,
    pharmacyId,
    mpStatus: mpPayment.status,
    paymentStatus,
    amount: mpPayment.transaction_amount,
  })

  if (existingPayment) {
    // Atualizar pagamento existente
    const paymentUpdateData: PaymentUpdate = {
      status: paymentStatus,
      paid_at: paymentStatus === 'approved' ? new Date().toISOString() : null,
      metodo: mpPayment.payment_type_id || null,
    }
    await supabase
      .from('payments')
      .update(paymentUpdateData as never)
      .eq('id', existingPayment.id)

    logWebhook(traceId, 'info', 'Pagamento existente atualizado', { paymentId })
  } else {
    // Buscar assinatura relacionada
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('id')
      .eq('pharmacy_id', pharmacyId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    // Criar novo pagamento
    const paymentInsertData: PaymentInsert = {
      pharmacy_id: pharmacyId,
      subscription_id: subscription?.id || null,
      valor: mpPayment.transaction_amount || 0,
      metodo: mpPayment.payment_type_id || null,
      status: paymentStatus,
      due_date: mpPayment.date_created?.split('T')[0] || new Date().toISOString().split('T')[0],
      paid_at: paymentStatus === 'approved' ? new Date().toISOString() : null,
      external_payment_id: paymentId,
      gateway: 'mercadopago',
    }
    await supabase
      .from('payments')
      .insert(paymentInsertData as never)

    logWebhook(traceId, 'info', 'Novo pagamento criado', { paymentId })
  }

  // Se pagamento aprovado, garantir que a farmácia está ativa
  if (paymentStatus === 'approved') {
    const now = new Date()
    const endDate = calculateSubscriptionEndDate(now)

    const pharmacyPaymentData: PharmacyUpdate = {
      status: 'active',
      subscription_ends_at: endDate.toISOString(),
    }
    await supabase
      .from('pharmacies')
      .update(pharmacyPaymentData as never)
      .eq('id', pharmacyId)

    logWebhook(traceId, 'info', 'Farmácia ativada via pagamento', { pharmacyId, paymentId })
  }
}

// GET - Endpoint para teste de conexão
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'Webhook Mercado Pago endpoint ativo',
  })
}
