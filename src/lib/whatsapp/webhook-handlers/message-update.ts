/**
 * Handles MESSAGES_UPDATE events (delivery ACKs)
 */

import { createAdminClient } from '@/lib/supabase/admin'
import {
  updateMessageStatusByWhatsappIdDB,
  getConversationIdByWhatsappMessageId,
  type MessageStatus,
} from '@/lib/whatsapp/db'
import { updateConversationJid } from './conversation-resolver'
import type { MessageUpdateData } from './types'

// 0=ERROR, 1=PENDING, 2=SERVER_ACK(sent), 3=DELIVERY_ACK(delivered), 4=READ, 5=PLAYED
const STATUS_MAP: Record<number, MessageStatus> = {
  0: 'failed',
  1: 'pending',
  2: 'sent',
  3: 'delivered',
  4: 'read',
  5: 'read',
}

export async function handleMessageUpdate(
  _instance: string,
  data: MessageUpdateData
): Promise<void> {
  const whatsappMessageId = data.key?.id
  const remoteJid = data.key?.remoteJid

  if (!whatsappMessageId) {
    console.log('[Webhook] Message update without message ID, skipping')
    return
  }

  if (!data.key?.fromMe) {
    console.log('[Webhook] Message update for incoming message, skipping')
    return
  }

  const numericStatus = data.update?.status
  if (numericStatus === undefined) {
    console.log('[Webhook] Message update without status, skipping')
    return
  }

  const status = STATUS_MAP[numericStatus] || 'pending'
  console.log(`[Webhook] Message ${whatsappMessageId} status update: ${numericStatus} -> ${status}`)

  await updateMessageStatusByWhatsappIdDB(whatsappMessageId, status)

  // Vincular JID a conversa quando receber ACK de entrega (status >= 3)
  if (remoteJid && numericStatus >= 3) {
    try {
      const conversationId = await getConversationIdByWhatsappMessageId(whatsappMessageId)
      if (conversationId) {
        const supabase = createAdminClient()
        await updateConversationJid(supabase, conversationId, remoteJid)
        console.log(`[Webhook] JID vinculado a conversa ${conversationId}: ${remoteJid}`)
      }
    } catch (err) {
      console.error('[Webhook] Erro ao vincular JID:', err)
    }
  }
}
