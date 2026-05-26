/**
 * Chatbot response logic for webhook
 * Handles AI response generation, product search, PIX, reminders
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { sendTextMessage } from '@/lib/evolution'
import { addMessageDB, createIntentNotificationDB } from '@/lib/whatsapp/db'
import { isLidJid, isRealPhoneNumber, normalizePhoneFromJid, normalizeBrazilianPhone } from '@/lib/whatsapp/phone-utils'
import { generateResponse, type PharmacyContext } from '@/lib/chatbot/response-generator'
import { computeTargetJid } from './conversation-resolver'
import { extractHealthConditions, saveHealthConditions, getCustomerHealthProfile } from '@/lib/crm/health-extractor'
import { formatHealthContextForPrompt } from '@/lib/crm/health-recommendations'
import {
  detectButtonResponse,
  handleButtonResponse,
  hasPendingRepurchaseReminder,
} from './button-handler'
import type { Conversation } from '@/lib/whatsapp/db'

type SupabaseAdmin = ReturnType<typeof createAdminClient>

interface ChatbotContext {
  supabase: SupabaseAdmin
  pharmacyId: string
  instance: string
  conversation: Conversation
  content: string
  senderName: string | null
  phoneSource: string
  remoteJid: string
}

export async function handleChatbotResponse(ctx: ChatbotContext): Promise<void> {
  const { supabase, pharmacyId, instance, conversation } = ctx
  const convId = conversation.id

  // Verificar timer de interacao humana (30 min)
  const { data: convData } = await supabase
    .from('conversations')
    .select('last_human_interaction_at')
    .eq('id', convId)
    .single()

  if (convData?.last_human_interaction_at) {
    const lastHumanTime = new Date(convData.last_human_interaction_at)
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000)
    if (lastHumanTime > thirtyMinutesAgo) {
      console.log('[Webhook] IA silenciada - atendimento humano ativo')
      return
    }
  }

  // Interceptar respostas de botoes interativos (carrossel de recompra/cross-sell)
  // antes de qualquer outro processamento. Aceita match exato OU "sim"/"nao"/"1"/"2"
  // se houver um lembrete recente para o cliente.
  const hasPendingRepurchase = await hasPendingRepurchaseReminder(
    supabase,
    pharmacyId,
    conversation.customer_id
  )
  const buttonClicked = detectButtonResponse(ctx.content, { hasPendingRepurchase })
  if (buttonClicked) {
    const targetJidForButton = computeTargetJid(
      ctx.conversation.phone_number,
      ctx.phoneSource,
      ctx.remoteJid
    )
    await handleButtonResponse(
      {
        supabase,
        pharmacyId,
        instance,
        conversation,
        targetJid: targetJidForButton,
        senderName: ctx.senderName,
      },
      buttonClicked
    )
    return
  }

  const pharmacy = await fetchPharmacyWithCatalog(supabase, pharmacyId)
  if (!pharmacy) return

  // CRM: buscar perfil de saude e enriquecer contexto
  const customerId = conversation.customer_id
  if (customerId) {
    const healthProfile = await getCustomerHealthProfile(pharmacyId, customerId)
    if (healthProfile.length > 0) {
      pharmacy.context.healthContext = formatHealthContextForPrompt(healthProfile)
    }
  }

  // CRM: extrair condicoes de saude da mensagem (async, nao bloqueia resposta)
  if (customerId) {
    extractHealthConditions(ctx.content)
      .then(conditions => {
        if (conditions.length > 0) {
          saveHealthConditions(pharmacyId, customerId, conditions, convId)
        }
      })
      .catch(err => console.error('[CRM] Erro na extracao de saude:', err))
  }

  // Gerar resposta do chatbot (IA decide via tool calling: busca, PIX, perfil de saude, info)
  const conversationContext = await buildConversationContext(supabase, convId)
  const chatbotResult = await generateResponse(
    ctx.content,
    pharmacy.context,
    conversationContext,
    undefined,
    supabase,
    customerId,
    convId
  )

  console.log(`[Webhook] Chatbot response (intent: ${chatbotResult.intent}): ${chatbotResult.response.slice(0, 100)}`)

  // Notificacao para intents criticos
  await notifyCriticalIntents(supabase, pharmacyId, convId, chatbotResult.intent, ctx.content, ctx.senderName, conversation)

  // Resolver targetJid com fallback por customer
  await resolvePhoneFromCustomer(supabase, conversation)
  const targetJid = computeTargetJid(
    conversation.phone_number,
    ctx.phoneSource,
    ctx.remoteJid
  )

  // Validar targetJid
  const targetDigits = normalizePhoneFromJid(targetJid)
  if (!isRealPhoneNumber(targetDigits) && !isLidJid(targetJid)) {
    console.error(`[Webhook] ERRO CRITICO: targetJid invalido: ${targetJid}`)
    return
  }

  console.log(`[Webhook] targetJid calculado: ${targetJid}`)

  // Cliente localizado e necessario apenas para criar lembrete (set_reminder).
  // A saudacao agora vem da propria IA, nao mais de um template fixo.
  const customer =
    chatbotResult.requiresAction === 'create_reminder'
      ? await findLinkedCustomer(supabase, pharmacyId, conversation)
      : null

  if (chatbotResult.requiresAction === 'create_reminder' && customer) {
    await handleCreateReminder(supabase, pharmacyId, customer)
  }

  if (chatbotResult.shouldEscalate) {
    console.log('[Webhook] Escalating to human, skipping auto-response')
    return
  }

  // Enviar resposta da IA
  console.log(`[Webhook] Enviando resposta para: ${targetJid}`)
  await sendTextMessage(targetJid, chatbotResult.response, instance)
  await saveOutgoingMessage(supabase, pharmacyId, convId, chatbotResult.response)
  console.log(`[Webhook] Chatbot Resposta enviada com sucesso para ${targetJid}`)
}

// --- Helper functions ---

async function fetchPharmacyWithCatalog(supabase: SupabaseAdmin, pharmacyId: string) {
  const { data: pharmacy } = await supabase.from('pharmacies').select('*').eq('id', pharmacyId).single()
  if (!pharmacy) return null

  const { data: products } = await supabase
    .from('products')
    .select('descricao, preco_venda, ativo, uso_continuo, categoria')
    .eq('pharmacy_id', pharmacyId)
    .eq('ativo', true)
    .is('deleted_at', null)
    .limit(50)

  const productCatalog = products?.map(p =>
    `- ${p.descricao}: R$ ${p.preco_venda?.toFixed(2) || 'Consulte'}${p.uso_continuo ? ' (Uso continuo)' : ''}`
  ).join('\n') || ''

  const context: PharmacyContext = {
    pharmacyId: pharmacy.id,
    name: pharmacy.nome_fantasia || pharmacy.razao_social,
    address: pharmacy.endereco
      ? `${pharmacy.endereco}, ${pharmacy.cidade} - ${pharmacy.estado}`
      : undefined,
    phone: pharmacy.telefone || undefined,
    whatsappPhone: pharmacy.whatsapp_phone || undefined,
    openingHours: undefined,
    productCatalog: productCatalog || undefined,
    pixKey: pharmacy.pix_key || undefined,
  }

  return { context, raw: pharmacy as Record<string, unknown> }
}

async function buildConversationContext(supabase: SupabaseAdmin, conversationId: string) {
  const { data: previousMessages } = await supabase
    .from('messages')
    .select('content, direction')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(10)

  return {
    previousMessages: previousMessages
      ?.reverse()
      .map((msg) => ({
        role: msg.direction === 'incoming' ? 'user' : 'assistant',
        content: msg.content,
      })) as Array<{ role: 'user' | 'assistant'; content: string }>,
  }
}

async function findLinkedCustomer(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  conversation: Conversation
) {
  const phone = conversation.phone_number
  if (!phone) return null

  const { data: customer } = await supabase
    .from('customers')
    .select('id, nome_completo')
    .eq('pharmacy_id', pharmacyId)
    .or(`whatsapp.eq.${phone},telefone.eq.${phone}`)
    .single()

  return customer
}


async function handleCreateReminder(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  customer: { id: string; nome_completo: string | null }
): Promise<void> {
  const scheduledDate = new Date()
  scheduledDate.setDate(scheduledDate.getDate() + 30)
  const isoString = scheduledDate.toISOString()
  const dateOnly = isoString.split('T')[0]

  await supabase.from('scheduled_reminders').insert({
    pharmacy_id: pharmacyId,
    customer_id: customer.id,
    reminder_type: 'custom',
    message_template: 'Ola {customer_name}, hora de repor seu medicamento!',
    message_variables: { customer_name: customer.nome_completo || 'Cliente' },
    scheduled_for: isoString,
    scheduled_date: dateOnly,
    status: 'pending',
  })

  console.log(`[Webhook] Lembrete agendado para o cliente: ${customer.id}`)
}

async function notifyCriticalIntents(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  conversationId: string,
  intent: string,
  content: string,
  senderName: string | null,
  conversation: Conversation
): Promise<void> {
  const criticalIntents = ['request_pix', 'talk_to_human', 'complaint', 'set_reminder', 'product_inquiry']
  if (!criticalIntents.includes(intent)) return

  await createIntentNotificationDB({
    pharmacyId,
    conversationId,
    customerName: conversation.customer_name || senderName,
    intent,
    messagePreview: content,
  }).catch(err => console.error('[Webhook] Erro ao criar notificacao de intent:', err))
}

async function resolvePhoneFromCustomer(
  supabase: SupabaseAdmin,
  conversation: Conversation
): Promise<void> {
  const phone = conversation.phone_number
  const customerId = conversation.customer_id

  if ((!phone || !isRealPhoneNumber(phone)) && customerId) {
    const { data: linkedCustomer } = await supabase
      .from('customers').select('telefone, whatsapp').eq('id', customerId).single()
    const customerPhone = linkedCustomer?.whatsapp || linkedCustomer?.telefone
    if (customerPhone && isRealPhoneNumber(customerPhone)) {
      const normalized = normalizeBrazilianPhone(customerPhone)
      if (normalized) {
        conversation.phone_number = normalized
        await supabase.from('conversations').update({ phone_number: normalized }).eq('id', conversation.id)
        console.log(`[Webhook] Fallback: phone_number recuperado do cliente: ${normalized}`)
      }
    }
  }
}

async function saveOutgoingMessage(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  conversationId: string,
  content: string
): Promise<void> {
  await addMessageDB({
    pharmacy_id: pharmacyId,
    conversation_id: conversationId,
    sender: 'bot',
    content,
    message_type: 'text',
    direction: 'outgoing',
    whatsapp_message_id: null,
    sent_at: new Date().toISOString(),
  })
}
