import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { validateWebhookSignature, getPayment } from '@/lib/mercadopago'

// Force Node.js runtime (uses crypto for HMAC validation)
export const runtime = 'nodejs'

/**
 * POST /api/notifications/mp
 * Recebe callbacks de pagamento do MercadoPago
 * Chamado automaticamente quando um pagamento PIX é aprovado
 */
export async function POST(request: NextRequest) {
  console.log('[MP-Webhook] ========== POST RECEBIDO ==========')

  try {
    const body = await request.json()
    console.log('[MP-Webhook] Payload:', JSON.stringify(body))

    // Validar assinatura HMAC (ignora em dev se MERCADOPAGO_WEBHOOK_SECRET não estiver configurado)
    const signature = request.headers.get('x-signature')
    const requestId = request.headers.get('x-request-id')
    const dataId = body?.data?.id || ''

    const isValid = validateWebhookSignature(dataId, signature, requestId)
    if (!isValid) {
      console.warn('[MP-Webhook] Assinatura inválida, rejeitando')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    // Ignorar eventos que não sejam de pagamento
    if (body.type !== 'payment') {
      console.log(`[MP-Webhook] Tipo "${body.type}" ignorado`)
      return NextResponse.json({ ok: true })
    }

    if (!dataId) {
      console.warn('[MP-Webhook] data.id ausente no payload')
      return NextResponse.json({ ok: true })
    }

    // Buscar detalhes do pagamento na API do MercadoPago
    const payment = await getPayment(dataId)
    console.log('[MP-Webhook] Status do pagamento:', payment.status)

    // Só processar pagamentos aprovados
    if (payment.status !== 'approved') {
      console.log(`[MP-Webhook] Pagamento ${dataId} não aprovado (status: ${payment.status}), ignorando`)
      return NextResponse.json({ ok: true })
    }

    const saleId = payment.external_reference
    if (!saleId) {
      console.error('[MP-Webhook] external_reference (saleId) ausente no pagamento:', dataId)
      return NextResponse.json({ ok: true })
    }

    console.log('[MP-Webhook] Pagamento aprovado para venda:', saleId)

    const supabase = createAdminClient()

    // Buscar a venda para obter pharmacy_id
    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .select('id, pharmacy_id, valor_total, status')
      .eq('id', saleId)
      .single()

    if (saleError || !sale) {
      console.error('[MP-Webhook] Venda não encontrada:', saleId, saleError)
      return NextResponse.json({ ok: true })
    }

    // Evitar duplo processamento
    if (sale.status === 'concluida') {
      console.log('[MP-Webhook] Venda já concluída, ignorando')
      return NextResponse.json({ ok: true })
    }

    // Atualizar venda: status concluída + registrar payment_id
    const { error: updateError } = await supabase
      .from('sales')
      .update({
        status: 'concluida',
        mercadopago_payment_id: String(payment.id),
      } as never)
      .eq('id', saleId)
      .eq('pharmacy_id', sale.pharmacy_id as string) // scoping de segurança

    if (updateError) {
      console.error('[MP-Webhook] Erro ao atualizar venda:', updateError)
      return NextResponse.json({ error: 'Erro ao atualizar venda' }, { status: 500 })
    }

    console.log('[MP-Webhook] Venda atualizada para concluída:', saleId)

    // Criar notificação para o lojista
    const valorFormatado = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(payment.transaction_amount || sale.valor_total || 0)

    await supabase
      .from('notifications')
      .insert({
        pharmacy_id: sale.pharmacy_id,
        type: 'sale',
        title: 'Pagamento PIX confirmado! ✅',
        message: `Venda confirmada. Valor recebido: ${valorFormatado}`,
        link: '/dashboard/vendas',
      } as never)

    console.log('[MP-Webhook] Notificação criada para pharmacy:', sale.pharmacy_id)

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[MP-Webhook] Erro ao processar webhook:', error)
    // Retornar 200 para MercadoPago não retentar infinitamente em erros de parse
    return NextResponse.json({ ok: true })
  }
}

/**
 * GET /api/notifications/mp
 * Endpoint de diagnóstico
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'MercadoPago webhook endpoint ativo',
    timestamp: new Date().toISOString(),
  })
}
