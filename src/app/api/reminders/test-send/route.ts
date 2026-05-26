/**
 * POST /api/reminders/test-send
 *
 * Endpoint de teste para disparar um lembrete de recompra imediato
 * para um cliente especifico (sem aguardar o cron). Util para validar
 * o fluxo de carrossel + handlers de botao em producao.
 *
 * Body: { customerId: string, productId?: string }
 *  - Se productId nao for informado, usa o ultimo produto comprado pelo cliente.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendTextMessageWithRetry } from '@/lib/evolution'
import {
  appendRepurchaseOptions,
  interpolateTemplate,
  REPURCHASE_TEMPLATES,
  type ReminderVariables,
} from '@/lib/reminders/templates'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !authUser) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
  }

  const { data: user } = await supabase
    .from('users')
    .select('pharmacy_id')
    .eq('id', authUser.id)
    .single()

  if (!user) {
    return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
  }

  const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

  let body: { customerId?: string; productId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Body inválido' }, { status: 400 })
  }

  if (!body.customerId) {
    return NextResponse.json(
      { error: 'customerId é obrigatório' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()

  // Buscar cliente
  const { data: customer } = await admin
    .from('customers')
    .select('id, nome_completo, whatsapp, whatsapp_opt_in')
    .eq('id', body.customerId)
    .eq('pharmacy_id', pharmacyId)
    .single()

  if (!customer) {
    return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 })
  }
  if (!customer.whatsapp) {
    return NextResponse.json(
      { error: 'Cliente não tem WhatsApp cadastrado' },
      { status: 400 }
    )
  }

  // Buscar farmacia
  const { data: pharmacy } = await admin
    .from('pharmacies')
    .select('nome_fantasia, whatsapp_instance_name')
    .eq('id', pharmacyId)
    .single()

  if (!pharmacy?.whatsapp_instance_name) {
    return NextResponse.json(
      { error: 'WhatsApp da farmácia não está conectado' },
      { status: 400 }
    )
  }

  // Buscar produto (informado ou o mais recente do cliente)
  let productName = 'seu medicamento'
  let productId: string | null = body.productId || null
  let lastPurchaseDate: Date | null = null

  if (productId) {
    const { data: product } = await admin
      .from('products')
      .select('id, descricao')
      .eq('id', productId)
      .eq('pharmacy_id', pharmacyId)
      .single()
    if (product) productName = product.descricao
  } else {
    const { data: lastSale } = await admin
      .from('sales')
      .select('data_venda, sale_items(product_id, products(id, descricao))')
      .eq('pharmacy_id', pharmacyId)
      .eq('customer_id', customer.id)
      .order('data_venda', { ascending: false })
      .limit(1)
      .single()

    const items = (lastSale as unknown as {
      data_venda: string
      sale_items: Array<{
        product_id: string | null
        products: { id: string; descricao: string } | null
      }>
    } | null)

    if (items?.sale_items?.[0]?.products) {
      productId = items.sale_items[0].products.id
      productName = items.sale_items[0].products.descricao
      lastPurchaseDate = new Date(items.data_venda)
    }
  }

  const daysSincePurchase = lastPurchaseDate
    ? Math.floor((Date.now() - lastPurchaseDate.getTime()) / (1000 * 60 * 60 * 24))
    : 25

  // Nome da assistente
  const { data: cfg } = await admin
    .from('chatbot_configs')
    .select('assistant_name')
    .eq('pharmacy_id', pharmacyId)
    .single()
  const assistantName = cfg?.assistant_name || 'Fabi'

  const variables: ReminderVariables = {
    customer_name: customer.nome_completo || 'Cliente',
    product_name: productName,
    pharmacy_name: pharmacy.nome_fantasia || undefined,
    assistant_name: assistantName,
    days_since_purchase: daysSincePurchase,
  }

  const message = interpolateTemplate(REPURCHASE_TEMPLATES.medium, variables)
  const messageWithOptions = appendRepurchaseOptions(message)
  const sendResult = await sendTextMessageWithRetry(
    customer.whatsapp,
    messageWithOptions,
    pharmacy.whatsapp_instance_name
  )

  if (!sendResult.success) {
    return NextResponse.json(
      {
        error: 'Falha ao enviar mensagem de teste',
        details: sendResult.error,
      },
      { status: 500 }
    )
  }

  // Registrar como lembrete enviado para auditoria
  await admin.from('scheduled_reminders').insert({
    pharmacy_id: pharmacyId,
    customer_id: customer.id,
    product_id: productId,
    reminder_type: 'repurchase',
    message_template: REPURCHASE_TEMPLATES.medium,
    message_variables: variables as unknown as Record<string, unknown>,
    scheduled_for: new Date().toISOString(),
    scheduled_date: new Date().toISOString().split('T')[0],
    status: 'sent',
    sent_at: new Date().toISOString(),
    whatsapp_message_id: sendResult.data?.key?.id || null,
    metadata: { test: true, days_since_purchase: daysSincePurchase },
  } as never)

  return NextResponse.json({
    success: true,
    message: 'Lembrete de teste enviado',
    customer: customer.nome_completo,
    product: productName,
    whatsappMessageId: sendResult.data?.key?.id,
  })
}
