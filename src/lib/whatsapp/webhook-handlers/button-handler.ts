/**
 * Handler para respostas de botoes interativos (carrossel) da Evolution API.
 *
 * Cliente clica "Sim, por favor!" -> dispara cross-sell + notifica farmacia.
 * Cliente clica "Não, ainda tenho" -> envia agradecimento.
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { sendTextMessage } from '@/lib/evolution'
import { addMessageDB, createIntentNotificationDB } from '@/lib/whatsapp/db'
import {
  REPURCHASE_BUTTONS,
  CROSS_SELL_BUTTONS,
  CROSS_SELL_TEMPLATE,
  REPURCHASE_DECLINE_MESSAGE,
  appendCrossSellOptions,
  interpolateTemplate,
} from '@/lib/reminders/templates'
import { getCustomerHealthProfile } from '@/lib/crm/health-extractor'
import { getRecommendationsForConditions } from '@/lib/crm/health-recommendations'
import type { Conversation } from '@/lib/whatsapp/db'

type SupabaseAdmin = ReturnType<typeof createAdminClient>

export type RecognizedButton =
  | 'repurchase_yes'
  | 'repurchase_no'
  | 'crosssell_yes'
  | 'crosssell_no'

const BUTTON_TEXT_MAP: Record<string, RecognizedButton> = {
  [REPURCHASE_BUTTONS.yes.text.toLowerCase()]: 'repurchase_yes',
  [REPURCHASE_BUTTONS.no.text.toLowerCase()]: 'repurchase_no',
  [CROSS_SELL_BUTTONS.yes.text.toLowerCase()]: 'crosssell_yes',
  [CROSS_SELL_BUTTONS.no.text.toLowerCase()]: 'crosssell_no',
}

/**
 * Padroes curtos de resposta a um lembrete de recompra que devem ser
 * tratados como clique de botao. Aceita digitos, palavras-chave e
 * variacoes comuns para que o cliente consiga responder do jeito que
 * preferir (Sim / 1 / Pode / Quero etc.).
 */
const SHORT_YES_PATTERN =
  /^(s|sim|si|claro|pode|quero|isso|ok|okay|certo|beleza|blz|aceito|positivo|com certeza|ja(?:\s+vou)?|fechou|1|um)[\s!.,]*$/i
const SHORT_NO_PATTERN =
  /^(n|nao|n[aã]o|nope|negativo|ainda nao|ainda n[aã]o|tenho|2|dois|outro dia|agora n[aã]o|n[aã]o,? obrigad[oa])[\s!.,]*$/i

/**
 * Detecta se a mensagem bate com um texto/atalho de botao conhecido.
 * So roda o reconhecimento curto (sim/nao/1/2) se houver um lembrete
 * recente pendente para o cliente, evitando capturar respostas em
 * conversas que nao envolvem botoes.
 */
export function detectButtonResponse(
  message: string,
  options: { hasPendingRepurchase?: boolean } = {}
): RecognizedButton | null {
  const normalized = message.trim().toLowerCase()

  // Match exato do texto do botao (caso o cliente copie/cole a opcao)
  const exact = BUTTON_TEXT_MAP[normalized]
  if (exact) return exact

  // Match por palavra curta - so vale se cliente acabou de receber lembrete
  if (!options.hasPendingRepurchase) return null

  if (SHORT_YES_PATTERN.test(normalized)) return 'repurchase_yes'
  if (SHORT_NO_PATTERN.test(normalized)) return 'repurchase_no'

  return null
}

interface ButtonContext {
  supabase: SupabaseAdmin
  pharmacyId: string
  instance: string
  conversation: Conversation
  targetJid: string
  senderName: string | null
}

/**
 * Verifica se ha um lembrete de recompra enviado nas ultimas 48h
 * para esse cliente. Usado para decidir se vale aceitar respostas
 * curtas como "sim"/"1" como clique de botao.
 */
export async function hasPendingRepurchaseReminder(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  customerId: string | null
): Promise<boolean> {
  if (!customerId) return false
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()

  const { data, error } = await supabase
    .from('scheduled_reminders')
    .select('id')
    .eq('pharmacy_id', pharmacyId)
    .eq('customer_id', customerId)
    .eq('reminder_type', 'repurchase')
    .eq('status', 'sent')
    .gte('sent_at', cutoff)
    .limit(1)

  if (error) {
    console.error('[ButtonHandler] erro ao verificar reminder pendente:', error)
    return false
  }
  return Boolean(data && data.length > 0)
}

/**
 * Despacha o botao recebido para o handler correto.
 */
export async function handleButtonResponse(
  ctx: ButtonContext,
  button: RecognizedButton
): Promise<void> {
  switch (button) {
    case 'repurchase_yes':
      await handleRepurchaseYes(ctx)
      return
    case 'repurchase_no':
    case 'crosssell_no':
      await sendDecline(ctx)
      return
    case 'crosssell_yes':
      await handleCrossSellYes(ctx)
      return
  }
}

async function handleRepurchaseYes(ctx: ButtonContext): Promise<void> {
  const { supabase, pharmacyId, conversation, targetJid, instance } = ctx
  const customerId = conversation.customer_id

  const customerName = await fetchCustomerFirstName(supabase, customerId)

  // Montar mensagem de cross-sell
  const parts: string[] = [
    interpolateTemplate(CROSS_SELL_TEMPLATE, { customer_name: customerName }),
  ]

  // Incluir historico de compras (ultimos 3 itens distintos)
  if (customerId) {
    const history = await fetchRecentProducts(supabase, pharmacyId, customerId)
    if (history.length > 0) {
      parts.push(`Você já comprou também: ${history.join(', ')}.`)
    }
  }

  // Incluir sugestoes baseadas em patologia do cliente
  if (customerId) {
    const suggestions = await fetchHealthSuggestions(pharmacyId, customerId)
    if (suggestions) {
      parts.push(suggestions)
      parts.push('Deseja incluir no carrinho?')
    }
  }

  const message = parts.join('\n\n')
  const messageWithOptions = appendCrossSellOptions(message)
  await sendTextMessage(targetJid, messageWithOptions, instance)

  await saveOutgoing(ctx, messageWithOptions)
  await notifyPharmacy(ctx, 'repurchase_yes', 'Cliente confirmou recompra')
}

async function handleCrossSellYes(ctx: ButtonContext): Promise<void> {
  const customerName = await fetchCustomerFirstName(ctx.supabase, ctx.conversation.customer_id)
  const message = `Perfeito, ${customerName}! Um atendente vai entrar em contato em instantes para finalizar seu pedido. 😊`

  await sendTextMessage(ctx.targetJid, message, ctx.instance)
  await saveOutgoing(ctx, message)
  await notifyPharmacy(ctx, 'crosssell_yes', 'Cliente quer incluir produtos adicionais')
}

async function sendDecline(ctx: ButtonContext): Promise<void> {
  const customerName = await fetchCustomerFirstName(ctx.supabase, ctx.conversation.customer_id)
  const message = interpolateTemplate(REPURCHASE_DECLINE_MESSAGE, { customer_name: customerName })

  await sendTextMessage(ctx.targetJid, message, ctx.instance)
  await saveOutgoing(ctx, message)
}

async function fetchCustomerFirstName(
  supabase: SupabaseAdmin,
  customerId: string | null
): Promise<string> {
  if (!customerId) return 'Cliente'
  const { data } = await supabase
    .from('customers')
    .select('nome_completo')
    .eq('id', customerId)
    .single()
  const full = data?.nome_completo || 'Cliente'
  return full.split(' ')[0]
}

async function fetchRecentProducts(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  customerId: string,
  limit = 3
): Promise<string[]> {
  const { data } = await supabase
    .from('sales')
    .select('sale_items(products(descricao))')
    .eq('pharmacy_id', pharmacyId)
    .eq('customer_id', customerId)
    .order('data_venda', { ascending: false })
    .limit(10)

  if (!data) return []

  const seen = new Set<string>()
  for (const sale of data as unknown as Array<{
    sale_items: Array<{ products: { descricao: string } | null }>
  }>) {
    for (const item of sale.sale_items || []) {
      const name = item.products?.descricao
      if (name && !seen.has(name)) {
        seen.add(name)
        if (seen.size >= limit) break
      }
    }
    if (seen.size >= limit) break
  }

  return Array.from(seen)
}

async function fetchHealthSuggestions(
  pharmacyId: string,
  customerId: string
): Promise<string | null> {
  const profile = await getCustomerHealthProfile(pharmacyId, customerId)
  if (profile.length === 0) return null

  const conditions = profile.map((p) => p.condition_type)
  const recs = getRecommendationsForConditions(conditions)
  if (recs.length === 0) return null

  const primary = recs[0]
  const productList = primary.products.slice(0, 3).join(', ')
  return `Os produtos a seguir ajudam no tratamento da ${primary.condition}:\n${productList}`
}

async function saveOutgoing(ctx: ButtonContext, content: string): Promise<void> {
  await addMessageDB({
    pharmacy_id: ctx.pharmacyId,
    conversation_id: ctx.conversation.id,
    sender: 'bot',
    content,
    message_type: 'text',
    direction: 'outgoing',
    whatsapp_message_id: null,
    sent_at: new Date().toISOString(),
  })
}

async function notifyPharmacy(
  ctx: ButtonContext,
  intent: string,
  preview: string
): Promise<void> {
  await createIntentNotificationDB({
    pharmacyId: ctx.pharmacyId,
    conversationId: ctx.conversation.id,
    customerName: ctx.conversation.customer_name || ctx.senderName,
    intent,
    messagePreview: preview,
  }).catch((err) =>
    console.error('[Webhook] Erro ao criar notificacao de botao:', err)
  )
}
