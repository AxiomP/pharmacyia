/**
 * Handles MESSAGES_UPSERT events (incoming/outgoing messages)
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { getPharmacyIdForInstance } from '@/lib/evolution'
import { addMessageDB, messageExistsByWhatsappIdDB } from '@/lib/whatsapp/db'
import { isLidJid, isRealPhoneNumber, normalizePhoneFromJid } from '@/lib/whatsapp/phone-utils'
import {
  findConversationByJidOrPhone,
  updateConversationJid,
  resolvePhoneSource,
  resolveConversation,
  enrichConversation,
} from './conversation-resolver'
import { handleChatbotResponse } from './chatbot-responder'
import type { MessageUpsertData } from './types'

// In-memory deduplication lock
const processingMessages = new Set<string>()

function normalizeMessageType(
  messageType: string | undefined
): 'text' | 'image' | 'audio' | 'video' | 'document' {
  if (!messageType || messageType === 'conversation' || messageType === 'extendedTextMessage') return 'text'
  if (messageType.startsWith('image')) return 'image'
  if (messageType.startsWith('video')) return 'video'
  if (messageType.startsWith('audio')) return 'audio'
  if (messageType.startsWith('document')) return 'document'
  return 'text'
}

export async function handleMessageUpsert(
  instance: string,
  data: MessageUpsertData
): Promise<void> {
  const remoteJid = data.key?.remoteJid
  const messageId = data.key?.id
  if (!remoteJid) return

  // Deduplication lock
  if (messageId) {
    if (processingMessages.has(messageId)) {
      console.log(`[Webhook] Message ${messageId} already being processed, skipping`)
      return
    }
    processingMessages.add(messageId)
    setTimeout(() => processingMessages.delete(messageId), 30000)
  }

  // fromMe: apenas atualizar timer humano
  if (data.key?.fromMe === true) {
    await handleFromMe(instance, remoteJid)
    return
  }

  // Resolver phoneSource (LID vs JID)
  let phoneSource = resolvePhoneSource(remoteJid, data.key?.participant)

  console.log(`[Webhook] remoteJid: ${remoteJid}, isLid: ${isLidJid(remoteJid)}, messageId: ${messageId}, phoneSource: ${phoneSource}`)

  // Ignorar grupos e broadcasts
  if (remoteJid.includes('@g.us') || remoteJid.includes('@broadcast')) {
    console.log(`[Webhook] Ignorando grupo/broadcast: ${remoteJid}`)
    return
  }

  // Mapear instancia para pharmacy_id
  const pharmacyId = await getPharmacyIdForInstance(instance)
  if (!pharmacyId) return

  const supabase = createAdminClient()

  // Buscar telefone da farmacia para filtros
  const { data: pharmacyRow } = await supabase
    .from('pharmacies')
    .select('whatsapp_phone')
    .eq('id', pharmacyId)
    .single()
  const pharmacyOwnPhone = pharmacyRow?.whatsapp_phone
    ? normalizePhoneFromJid(pharmacyRow.whatsapp_phone)
    : null

  // Guard: phoneSource e o numero da farmacia
  if (pharmacyOwnPhone) {
    const sourceDigits = normalizePhoneFromJid(phoneSource)
    if (sourceDigits === pharmacyOwnPhone) {
      console.log(`[Webhook] phoneSource (${phoneSource}) e o numero da farmacia, resetando para remoteJid`)
      phoneSource = remoteJid
    }
  }

  // Guard: remoteJid e o proprio numero da farmacia
  if (pharmacyOwnPhone) {
    const remoteDigits = normalizePhoneFromJid(remoteJid)
    if (remoteDigits === pharmacyOwnPhone) {
      console.log(`[Webhook] remoteJid (${remoteJid}) e o numero da propria farmacia, ignorando`)
      return
    }
  }

  // Buscar config do chatbot
  const { data: config } = await supabase
    .from('chatbot_configs')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .single()

  const chatbotEnabled = !config || config.is_active !== false
  if (!chatbotEnabled) {
    console.log(`[Webhook] Chatbot desativado para pharmacy ${pharmacyId}`)
  }

  // Resolver conversa
  const conversation = await resolveConversation(
    supabase, pharmacyId, remoteJid, phoneSource,
    messageId, data.pushName, pharmacyOwnPhone
  )
  if (!conversation) return

  // Atualizar JID e enriquecer conversa
  await updateConversationJid(supabase, conversation.id, remoteJid)
  await enrichConversation(supabase, conversation, pharmacyId, phoneSource, data.pushName, pharmacyOwnPhone)

  // Extrair conteudo da mensagem
  const content = extractMessageContent(data)
  const senderName = data.pushName || null

  // Check de duplicatas
  if (data.key?.id) {
    const exists = await messageExistsByWhatsappIdDB(data.key.id)
    if (exists) return
  }

  // LID/JID deduplication por conteudo + timestamp
  const { data: recentDuplicate } = await supabase
    .from('messages')
    .select('id')
    .eq('pharmacy_id', pharmacyId)
    .eq('conversation_id', conversation.id)
    .eq('content', content)
    .eq('direction', 'incoming')
    .gte('created_at', new Date(Date.now() - 5000).toISOString())
    .limit(1)

  if (recentDuplicate?.length) {
    console.log('[Webhook] Duplicate message detected (LID/JID), skipping')
    return
  }

  // Atualizar conversa com ultima mensagem
  await supabase
    .from('conversations')
    .update({
      customer_name: senderName || undefined,
      last_message: content,
      last_message_at: new Date().toISOString(),
      last_whatsapp_jid: remoteJid,
    })
    .eq('id', conversation.id)

  // Salvar mensagem no banco
  await addMessageDB({
    pharmacy_id: pharmacyId,
    conversation_id: conversation.id,
    sender: conversation.phone_number,
    content,
    message_type: normalizeMessageType(data.messageType),
    direction: 'incoming',
    whatsapp_message_id: data.key?.id || null,
    sent_at: data.messageTimestamp
      ? new Date(data.messageTimestamp * 1000).toISOString()
      : new Date().toISOString(),
  })

  console.log(`[Webhook] Mensagem salva na conversa ${conversation.id}`)

  // Chatbot response
  if (!chatbotEnabled) return

  try {
    await handleChatbotResponse({
      supabase,
      pharmacyId,
      instance,
      conversation,
      content,
      senderName,
      phoneSource,
      remoteJid,
    })
  } catch (chatbotError) {
    console.error('[Webhook] Chatbot error (continuing):', chatbotError)
  }
}

async function handleFromMe(instance: string, remoteJid: string): Promise<void> {
  const pharmacyId = await getPharmacyIdForInstance(instance)
  if (!pharmacyId) return

  const supabase = createAdminClient()
  const existingConv = await findConversationByJidOrPhone(supabase, pharmacyId, remoteJid)

  if (existingConv) {
    await supabase
      .from('conversations')
      .update({ last_human_interaction_at: new Date().toISOString() } as never)
      .eq('id', existingConv.id)
    console.log(`[Webhook] fromMe: timer humano atualizado na conversa ${existingConv.id}`)
  } else {
    console.log(`[Webhook] fromMe: sem conversa existente para ${remoteJid}, ignorando`)
  }
}

function extractMessageContent(data: MessageUpsertData): string {
  const msg = data.message as Record<string, unknown> | undefined
  const buttonsResponse = msg?.buttonsResponseMessage as
    | { selectedDisplayText?: string; selectedButtonId?: string }
    | undefined
  const templateReply = msg?.templateButtonReplyMessage as
    | { selectedDisplayText?: string; selectedId?: string }
    | undefined
  const interactiveResponse = msg?.interactiveResponseMessage as
    | { body?: { text?: string } }
    | undefined
  const listResponse = msg?.listResponseMessage as
    | { singleSelectReply?: { selectedRowId?: string }; title?: string }
    | undefined

  return (
    data.message?.conversation ||
    data.message?.extendedTextMessage?.text ||
    buttonsResponse?.selectedDisplayText ||
    templateReply?.selectedDisplayText ||
    interactiveResponse?.body?.text ||
    listResponse?.title ||
    (msg as { imageMessage?: { caption?: string } })?.imageMessage?.caption ||
    (msg as { videoMessage?: { caption?: string } })?.videoMessage?.caption ||
    (msg as { documentMessage?: { caption?: string; fileName?: string } })?.documentMessage?.caption ||
    (msg as { documentMessage?: { fileName?: string } })?.documentMessage?.fileName ||
    '[Midia recebida]'
  )
}
