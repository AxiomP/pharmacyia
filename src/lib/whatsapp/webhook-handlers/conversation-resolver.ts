/**
 * Conversation resolution logic for webhook
 * Handles JID/LID lookup, phone matching, and conversation creation
 */

import { createAdminClient } from '@/lib/supabase/admin'
import {
  isLidJid,
  isRealPhoneNumber,
  normalizePhoneFromJid,
  normalizeBrazilianPhone,
} from '@/lib/whatsapp/phone-utils'
import {
  findConversationByJidDB,
  getConversationByPhoneDB,
  upsertConversationDB,
  linkConversationToCustomerDB,
  type Conversation,
} from '@/lib/whatsapp/db'

type SupabaseAdmin = ReturnType<typeof createAdminClient>

/**
 * Busca conversa por JID ou numero de telefone
 */
export async function findConversationByJidOrPhone(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  remoteJid: string
): Promise<Conversation | null> {
  const rawDigits = normalizePhoneFromJid(remoteJid)
  const purePhone = isRealPhoneNumber(rawDigits) ? rawDigits : null

  console.log(`[Webhook] Buscando conversa para: ${remoteJid} (Telefone Detectado: ${purePhone || 'Nenhum/LID'})`)

  let conversation = await findConversationByJidDB(pharmacyId, remoteJid)
  if (conversation) {
    console.log(`[Webhook] Localizado via JID: ${conversation.id}`)
    return conversation
  }

  if (purePhone) {
    conversation = await getConversationByPhoneDB(pharmacyId, purePhone)
    if (conversation) {
      console.log(`[Webhook] Localizado via Telefone: ${conversation.id}. Atualizando JID...`)
      await updateConversationJid(supabase, conversation.id, remoteJid)
      return conversation
    }
  }

  return null
}

/**
 * Atualiza o last_whatsapp_jid da conversa
 * Nao sobrescreve um JID de telefone real com um LID
 */
export async function updateConversationJid(
  supabase: SupabaseAdmin,
  conversationId: string,
  jid: string
): Promise<void> {
  if (isLidJid(jid)) {
    const { data: existing } = await supabase
      .from('conversations')
      .select('last_whatsapp_jid')
      .eq('id', conversationId)
      .single()

    if (existing?.last_whatsapp_jid && !isLidJid(existing.last_whatsapp_jid)) {
      console.log(`[Webhook] Mantendo JID real existente: ${existing.last_whatsapp_jid} (ignorando LID: ${jid})`)
      return
    }
  }

  const { error } = await supabase
    .from('conversations')
    .update({ last_whatsapp_jid: jid })
    .eq('id', conversationId)

  if (error) {
    console.error('[Webhook] Erro ao atualizar JID:', error)
  } else {
    console.log(`[Webhook] JID atualizado: ${jid}`)
  }
}

/**
 * Calcula o targetJid correto para envio de mensagens
 */
export function computeTargetJid(
  conversationPhone: string | null | undefined,
  phoneSource: string,
  remoteJid: string
): string {
  if (conversationPhone && isRealPhoneNumber(conversationPhone)) {
    return `${conversationPhone}@s.whatsapp.net`
  }
  if (!isLidJid(phoneSource) && phoneSource !== remoteJid) {
    return phoneSource
  }
  return remoteJid
}

/**
 * Tenta descobrir a conversa atraves do ID da mensagem (autodescoberta LID)
 */
export async function tryBindLidViaMessageId(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  messageId: string,
  lid: string
): Promise<Conversation | null> {
  const { data: sentMessage } = await supabase
    .from('messages')
    .select('conversation_id')
    .eq('pharmacy_id', pharmacyId)
    .eq('whatsapp_message_id', messageId)
    .single()

  if (!sentMessage?.conversation_id) return null

  console.log(`[Webhook] Autodescoberta: messageId ${messageId} pertence a conversa ${sentMessage.conversation_id}`)

  await supabase
    .from('conversations')
    .update({ last_whatsapp_jid: lid })
    .eq('id', sentMessage.conversation_id)

  console.log(`[Webhook] LID vinculado via autodescoberta: ${lid} -> conversa ${sentMessage.conversation_id}`)

  const { data: conversation } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', sentMessage.conversation_id)
    .single()

  return conversation as Conversation | null
}

/**
 * Resolve phoneSource do remoteJid, tratando LID vs phone JID
 */
export function resolvePhoneSource(
  remoteJid: string,
  participant?: string
): string {
  if (!isLidJid(remoteJid)) return remoteJid

  if (participant) {
    const participantDigits = normalizePhoneFromJid(participant)
    if (isRealPhoneNumber(participantDigits)) {
      console.log(`[Webhook] LID detectado, usando participant como fonte: ${participant}`)
    } else {
      console.log(`[Webhook] LID detectado, usando participant (nao-real) como fonte: ${participant}`)
    }
    return participant
  }

  return remoteJid
}

/**
 * Resolve ou cria conversa para uma mensagem recebida
 */
export async function resolveConversation(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  remoteJid: string,
  phoneSource: string,
  messageId: string | undefined,
  pushName: string | undefined,
  pharmacyOwnPhone: string | null
): Promise<Conversation | null> {
  const isLid = isLidJid(remoteJid)

  // 1. Busca direta por JID ou telefone
  let conversation = await findConversationByJidOrPhone(supabase, pharmacyId, remoteJid)

  // 2. Autodescoberta LID via messageId
  if (!conversation && isLid && messageId) {
    console.log(`[Webhook] LID desconhecido, tentando autodescoberta via messageId...`)
    conversation = await tryBindLidViaMessageId(supabase, pharmacyId, messageId, remoteJid)
  }

  // 3. Tentar vincular por telefone ou customer
  if (!conversation) {
    console.log(`[Webhook] Cliente novo ou nao identificado. Tentando resolver antes de criar...`)
    const rawDigits = normalizePhoneFromJid(phoneSource)
    const phoneToSave = isRealPhoneNumber(rawDigits) ? rawDigits : ''

    if (pharmacyOwnPhone && phoneToSave === pharmacyOwnPhone) {
      console.log(`[Webhook] ABORTANDO: phoneToSave (${phoneToSave}) e o numero da propria farmacia`)
      return null
    }

    if (phoneToSave && isLid) {
      conversation = await tryLinkLidByPhone(supabase, pharmacyId, phoneToSave, remoteJid)
    }

    if (!conversation) {
      conversation = await upsertConversationDB({
        pharmacy_id: pharmacyId,
        phone_number: phoneToSave,
        customer_name: pushName || 'Cliente WhatsApp',
        last_whatsapp_jid: remoteJid,
        unread_count: 1,
      })
      console.log(`[Webhook] Nova conversa criada. Phone: "${phoneToSave}", JID: ${remoteJid}`)
    }
  }

  return conversation
}

async function tryLinkLidByPhone(
  supabase: SupabaseAdmin,
  pharmacyId: string,
  phoneToSave: string,
  remoteJid: string
): Promise<Conversation | null> {
  // Tentar via customers
  const { data: matchedCustomer } = await supabase
    .from('customers')
    .select('id')
    .eq('pharmacy_id', pharmacyId)
    .is('deleted_at', null)
    .or(`telefone.eq.${phoneToSave},whatsapp.eq.${phoneToSave}`)
    .maybeSingle()

  if (matchedCustomer) {
    const { data: existingConv } = await supabase
      .from('conversations')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .eq('customer_id', matchedCustomer.id)
      .maybeSingle()

    if (existingConv) {
      await updateConversationJid(supabase, existingConv.id, remoteJid)
      console.log(`[Webhook] LID vinculado via customers (telefone): ${existingConv.id}`)
      return existingConv as unknown as Conversation
    }
  }

  // Fallback: buscar diretamente em conversations pelo phone_number
  const existingByPhone = await getConversationByPhoneDB(pharmacyId, phoneToSave)
  if (existingByPhone) {
    await updateConversationJid(supabase, existingByPhone.id, remoteJid)
    console.log(`[Webhook] LID vinculado a conversa existente por telefone: ${existingByPhone.id}`)
    return existingByPhone
  }

  return null
}

/**
 * Enriquece conversa com customer_id e phone_number quando possivel
 */
export async function enrichConversation(
  supabase: SupabaseAdmin,
  conversation: Conversation,
  pharmacyId: string,
  phoneSource: string,
  pushName: string | undefined,
  pharmacyOwnPhone: string | null
): Promise<void> {
  const convId = conversation.id as string

  // Vincular customer_id se ainda nao vinculado
  if (!conversation.customer_id && conversation.phone_number && conversation.phone_number !== '') {
    await linkConversationToCustomerDB(convId, pharmacyId, conversation.phone_number as string)
    const { data: refreshed } = await supabase
      .from('conversations')
      .select('customer_id')
      .eq('id', convId)
      .single()
    if (refreshed?.customer_id) {
      conversation.customer_id = refreshed.customer_id
      console.log(`[Webhook] Vinculando mensagem ao cliente ID: ${refreshed.customer_id}`)
    }
  }

  // Backfill phone_number
  if (!conversation.phone_number || conversation.phone_number === '') {
    const incomingDigits = normalizePhoneFromJid(phoneSource)
    if (isRealPhoneNumber(incomingDigits) && incomingDigits !== pharmacyOwnPhone) {
      const normalizedPhone = normalizeBrazilianPhone(incomingDigits)
      if (normalizedPhone) {
        await supabase.from('conversations').update({ phone_number: normalizedPhone }).eq('id', convId)
        conversation.phone_number = normalizedPhone
        console.log(`[Webhook] Backfill phone_number: ${normalizedPhone} na conversa ${convId}`)

        if (!conversation.customer_id) {
          await linkConversationToCustomerDB(convId, pharmacyId, normalizedPhone)
          const { data: refreshed } = await supabase
            .from('conversations')
            .select('customer_id')
            .eq('id', convId)
            .single()
          if (refreshed?.customer_id) {
            conversation.customer_id = refreshed.customer_id
            console.log(`[Webhook] Conversa vinculada ao cliente por telefone: ${refreshed.customer_id}`)
          }
        }
      }
    }
  }

  // Fallback por nome (pushName)
  if (!conversation.customer_id && pushName && pushName.length >= 3) {
    const { data: customerByName } = await supabase
      .from('customers')
      .select('id, telefone, whatsapp')
      .eq('pharmacy_id', pharmacyId)
      .ilike('nome_completo', `%${pushName}%`)
      .is('deleted_at', null)
      .limit(1)
      .maybeSingle()

    if (customerByName) {
      await supabase.from('conversations').update({ customer_id: customerByName.id }).eq('id', convId)
      conversation.customer_id = customerByName.id
      console.log(`[Webhook] Conversa vinculada ao cliente por nome: ${customerByName.id} (pushName: "${pushName}")`)

      if (!conversation.phone_number || conversation.phone_number === '') {
        const customerPhone = customerByName.whatsapp || customerByName.telefone
        if (customerPhone) {
          const normalizedCustomerPhone = normalizeBrazilianPhone(customerPhone)
          if (normalizedCustomerPhone) {
            await supabase.from('conversations').update({ phone_number: normalizedCustomerPhone }).eq('id', convId)
            conversation.phone_number = normalizedCustomerPhone
            console.log(`[Webhook] phone_number preenchido via cliente por nome: ${normalizedCustomerPhone}`)
          }
        }
      }
    }
  }
}
