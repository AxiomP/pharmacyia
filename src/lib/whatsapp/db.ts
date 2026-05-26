/**
 * WhatsApp Database Persistence Layer
 *
 * This module replaces the in-memory store with proper database persistence.
 * Uses Supabase for all CRUD operations with proper RLS enforcement.
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { conversationSchema, messageSchema, type ConversationInput, type MessageInput } from '@/lib/validations/whatsapp'
import { normalizeBrazilianPhone, isLidJid } from '@/lib/whatsapp/phone-utils'

// Database types matching the schema
export interface Conversation {
  id: string
  pharmacy_id: string
  customer_id: string | null
  phone_number: string
  customer_name: string | null
  last_message: string | null
  last_message_at: string | null
  unread_count: number
  created_at: string
  updated_at: string
  last_whatsapp_jid: string | null
  whatsapp_jids: string[] | null
  whatsapp_lid: string | null
}

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'

export interface Message {
  id: string
  pharmacy_id: string
  conversation_id: string
  sender: string
  content: string
  message_type: string
  direction: 'incoming' | 'outgoing'
  whatsapp_message_id: string | null
  sent_at: string
  read_at: string | null
  created_at: string
  status: MessageStatus
}

// ============================================================
// CONVERSATION OPERATIONS
// ============================================================

/**
 * Normalizes a phone number by removing JID suffixes and non-digit characters,
 * then ensures the 9th digit is present for Brazilian mobile numbers.
 *
 * e.g., "558488014242@s.whatsapp.net" -> "5584988014242" (adds the 9)
 * e.g., "5584988014242@s.whatsapp.net" -> "5584988014242" (keeps the 9)
 */
function normalizePhoneNumber(phone: string): string {
  if (!phone) return ''; // Se não houver número, retorna vazio

  // Importamos a lógica de validação
  const digits = phone.replace(/@.*$/, '').replace(/\D/g, '');

  // BLINDAGEM: Se tiver 15 ou mais dígitos, é um LID. 
  // Retornamos vazio para não sujar a coluna phone_number.
  if (digits.length >= 15) {
    return '';
  }

  // Se for um número real, segue a normalização brasileira (adiciona o 9)
  const normalized = normalizeBrazilianPhone(digits);
  return normalized || digits;
}

/**
 * Creates or updates a conversation
 * If conversation with same pharmacy_id + phone_number exists, updates it
 * Otherwise creates a new conversation
 */
export async function upsertConversationDB(data: ConversationInput): Promise<Conversation> {
  const validatedData = conversationSchema.parse(data)
  const supabase = createAdminClient()

  // 1. Normaliza o telefone (retornará '' se for LID)
  let normalizedPhone = normalizePhoneNumber(validatedData.phone_number)

  // 2. LÓGICA DE RESGATE: Se for LID, tenta buscar o número real na tabela 'customers'
  if (!normalizedPhone && validatedData.last_whatsapp_jid) {
    const { data: customer } = await supabase
      .from('customers')
      .select('whatsapp')
      .eq('pharmacy_id', validatedData.pharmacy_id)
      .eq('nome_completo', validatedData.customer_name || '') // Busca pelo nome que vem do pushName
      .is('deleted_at', null)
      .maybeSingle()

    if (customer?.whatsapp) {
      normalizedPhone = customer.whatsapp // Recuperou o número real!
    }
  }

  // 3. BUSCA INTELIGENTE: Tenta achar a conversa pelo JID ou pelo Telefone
  const orCondition = normalizedPhone 
    ? `last_whatsapp_jid.eq.${validatedData.last_whatsapp_jid},phone_number.eq.${normalizedPhone}`
    : `last_whatsapp_jid.eq.${validatedData.last_whatsapp_jid}`;

  const { data: existing } = await supabase
    .from('conversations')
    .select('*')
    .eq('pharmacy_id', validatedData.pharmacy_id)
    .or(orCondition)
    .maybeSingle();

  if (existing) {
    // BLINDAGEM: Não deixa o LID vazio sobrescrever um número de chip que já existe no banco
    const phoneToStore = (normalizedPhone && normalizedPhone.length > 0)
      ? normalizedPhone
      : existing.phone_number;

    // FIX: Não sobrescrever um JID real (@s.whatsapp.net) com um LID (@lid)
    const incomingIsLid = isLidJid(validatedData.last_whatsapp_jid || '');
    const existingIsRealJid = existing.last_whatsapp_jid && !isLidJid(existing.last_whatsapp_jid);
    const jidToStore = (incomingIsLid && existingIsRealJid)
      ? existing.last_whatsapp_jid
      : validatedData.last_whatsapp_jid;

    const { data: updated, error } = await supabase
      .from('conversations')
      .update({
        customer_name: validatedData.customer_name ?? existing.customer_name,
        last_message: validatedData.last_message ?? existing.last_message,
        last_message_at: validatedData.last_message_at ?? existing.last_message_at,
        phone_number: phoneToStore, // Preserva o número real ou salva o novo
        last_whatsapp_jid: jidToStore, // FIX: Preserva JID real se existir
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single()

    if (error) throw new Error(`Failed to update conversation: ${error.message}`)
    return (updated as unknown) as Conversation
  
  } else {
    console.log('[DB] Criando nova conversa com Phone:', normalizedPhone || 'LID/Vazio')
    // 1. Aqui definimos 'inserted' para receber o resultado do Supabase
    const { data: inserted, error } = await supabase
      .from('conversations')
      .insert({
        pharmacy_id: validatedData.pharmacy_id,
        customer_id: validatedData.customer_id ?? null,
        phone_number: normalizedPhone,
        customer_name: validatedData.customer_name ?? null,
        last_message: validatedData.last_message ?? null,
        last_message_at: validatedData.last_message_at ?? null,
        unread_count: validatedData.unread_count ?? 0,
        last_whatsapp_jid: validatedData.last_whatsapp_jid,
      })
      .select()
      .single()

    if (error || !inserted) {
      console.error('[DB] Error creating conversation:', error)
      throw new Error(`Failed to create conversation: ${error?.message || 'Unknown error'}`)
    }

    if (!validatedData.customer_id && normalizedPhone) {
      await linkConversationToCustomerDB(inserted.id, validatedData.pharmacy_id, normalizedPhone)
    }

    console.log('[DB] Nova conversa criada com sucesso:', inserted.id)
    return (inserted as unknown) as Conversation
  }
}

/**
 * Gets all conversations for a pharmacy
 * Sorted by last_message_at descending (most recent first)
 */
export async function getConversationsByPharmacyDB(pharmacyId: string): Promise<Conversation[]> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .order('last_message_at', { ascending: false, nullsFirst: false })

  if (error) {
    console.error('[DB] Error fetching conversations:', error)
    throw new Error(`Failed to fetch conversations: ${error.message}`)
  }

  return (data as any[]) as Conversation[]
}

/**
 * Gets a specific conversation by ID
 */
export async function getConversationByIdDB(conversationId: string): Promise<Conversation | null> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .eq('id', conversationId)
    .single()

  if (error) {
    console.error('[DB] Error fetching conversation:', error)
    throw new Error(`Failed to fetch conversation: ${error.message}`)
  }

  return (data as unknown) as Conversation
}

/**
 * Gets a conversation by pharmacy_id and phone_number
 * Useful for finding existing conversation before creating new one
 */
export async function getConversationByPhoneDB(
  pharmacyId: string,
  phoneNumber: string
): Promise<Conversation | null> {
  const supabase = createAdminClient()
  // O erro acontece aqui porque o TS não tem certeza se phone_number existe
  const normalizedPhone = normalizePhoneNumber(phoneNumber);

  // Normalize phone for lookup
  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .eq('phone_number', normalizedPhone)
    .maybeSingle()
  if (error) {
    console.error('[DB] Error fetching conversation by phone:', error)
    return null
  }

  return (data as unknown) as Conversation
}

export async function findConversationByJidDB(pharmacyId: string, jid: string): Promise<Conversation | null> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('conversations')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .or(`last_whatsapp_jid.eq.${jid},whatsapp_jids.cs.{${jid}}`) // Busca no JID atual OU no array de JIDs antigos
    .maybeSingle()

  if (error) {
    console.error('[DB] Error finding conversation by JID:', error)
    return null
  }

  return (data as unknown) as Conversation
}

// ============================================================
// MESSAGE OPERATIONS
// ============================================================

/**
 * Adds a new message to the database
 * Automatically updates conversation's last_message via database trigger
 */
export async function addMessageDB(data: MessageInput): Promise<Message> {
  console.log('[DB] addMessageDB chamado com:', JSON.stringify(data, null, 2))

  // Validate input
  const validatedData = messageSchema.parse(data)
  console.log('[DB] Mensagem validada')

  const supabase = createAdminClient()

  const { data: inserted, error } = await supabase
    .from('messages')
    .insert({
      pharmacy_id: validatedData.pharmacy_id,
      conversation_id: validatedData.conversation_id,
      sender: validatedData.sender,
      content: validatedData.content,
      message_type: validatedData.message_type ?? 'text',
      direction: validatedData.direction,
      whatsapp_message_id: validatedData.whatsapp_message_id ?? null,
      sent_at: validatedData.sent_at ?? new Date().toISOString(),
      read_at: validatedData.direction === 'outgoing' ? new Date().toISOString() : null,
      status: validatedData.direction === 'incoming' ? 'read' : 'pending',
    })
    .select()
    .single()

  if (error) {
    console.error('[DB] Error adding message:', error)
    throw new Error(`Failed to add message: ${error.message}`)
  }

  return inserted as Message
}

/**
 * Gets all messages for a conversation
 * Sorted by sent_at ascending (oldest first)
 */
export async function getMessagesByConversationDB(conversationId: string): Promise<Message[]> {
  const supabase = createAdminClient()
  console.log('[DB] Fetching messages for conversation:', conversationId)

  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('sent_at', { ascending: true })

  console.log('[DB] Messages query result:', { count: data?.length ?? 0, error: error?.message })

  if (error) {
    console.error('[DB] Error fetching messages:', error)
    throw new Error(`Failed to fetch messages: ${error.message}`)
  }

  return (data as Message[]) || []
}

/**
 * Marks all incoming messages in a conversation as read
 * Also resets the conversation's unread_count to 0
 */
export async function markMessagesAsReadDB(conversationId: string): Promise<void> {
  const supabase = createAdminClient()

  const now = new Date().toISOString()

  // Mark all unread incoming messages as read
  const { error: messagesError } = await supabase
    .from('messages')
    .update({ read_at: now })
    .eq('conversation_id', conversationId)
    .eq('direction', 'incoming')
    .is('read_at', null)

  if (messagesError) {
    console.error('[DB] Error marking messages as read:', messagesError)
    throw new Error(`Failed to mark messages as read: ${messagesError.message}`)
  }

  // Reset unread count on conversation
  const { error: conversationError } = await supabase
    .from('conversations')
    .update({ unread_count: 0 })
    .eq('id', conversationId)

  if (conversationError) {
    console.error('[DB] Error resetting unread count:', conversationError)
    throw new Error(`Failed to reset unread count: ${conversationError.message}`)
  }
}

/**
 * Checks if a message with the given WhatsApp message ID already exists
 * Used for deduplication in webhook handler
 */
export async function messageExistsByWhatsappIdDB(whatsappMessageId: string): Promise<boolean> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('messages')
    .select('id')
    .eq('whatsapp_message_id', whatsappMessageId)
    .single()

  if (error) {
    if (error.code === 'PGRST116') {
      // Not found
      return false
    }
    console.error('[DB] Error checking message existence:', error)
    // On error, assume it doesn't exist to avoid blocking new messages
    return false
  }

  return !!data
}

/**
 * Updates the status of a message by its WhatsApp message ID
 * Used by webhook handler to update delivery status (sent, delivered, read)
 */
export async function updateMessageStatusByWhatsappIdDB(
  whatsappMessageId: string,
  status: MessageStatus
): Promise<void> {
  const supabase = createAdminClient()

  const { error } = await supabase
    .from('messages')
    .update({ status })
    .eq('whatsapp_message_id', whatsappMessageId)

  if (error) {
    console.error('[DB] Error updating message status:', error)
  } else {
    console.log(`[DB] Message ${whatsappMessageId} status updated to: ${status}`)
  }
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

/**
 * Attempts to link a conversation to an existing customer by phone number
 * Called after creating a new conversation
 * Searches both 'telefone' and 'whatsapp' fields
 */
export async function linkConversationToCustomerDB(conversationId: string, pharmacyId: string, phoneNumber: string): Promise<void> {
  
  if (!phoneNumber || phoneNumber.length >= 15) {
    console.log('[DB] Ignorando link por telefone: número inválido ou LID.');
    return;
  }
  
  const supabase = createAdminClient()

  // Normalize phone for lookup
  const normalizedPhone = normalizePhoneNumber(phoneNumber)

  if (!normalizedPhone) return;

  // Try to find customer by phone - search both telefone AND whatsapp fields
  const { data: customer } = await supabase
    .from('customers')
    .select('id')
    .eq('pharmacy_id', pharmacyId)
    .is('deleted_at', null)
    .or(`telefone.eq.${normalizedPhone},whatsapp.eq.${normalizedPhone}`)
    .maybeSingle()

  if (customer) {
    // Link conversation to customer
    const { error } = await supabase
      .from('conversations')
      .update({ customer_id: customer.id })
      .eq('id', conversationId)

    if (error) {
      console.error('[DB] Error linking conversation to customer:', error)
    } else {
      console.log(`[DB] Conversation ${conversationId} linked to customer ${customer.id}`)
    }
  }
}

/**
 * Gets the conversation_id for a message by its WhatsApp message ID
 * Used by webhook to link JID when receiving ACK
 */
export async function getConversationIdByWhatsappMessageId(
  whatsappMessageId: string
): Promise<string | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('messages')
    .select('conversation_id')
    .eq('whatsapp_message_id', whatsappMessageId)
    .single()

  if (error || !data) {
    return null
  }
  return data.conversation_id
}

// ============================================================
// NOTIFICATION OPERATIONS
// ============================================================

const INTENT_LABELS: Record<string, string> = {
  request_pix: 'Solicitou PIX 💰',
  talk_to_human: 'Quer falar com atendente',
  complaint: 'Reclamação',
  set_reminder: 'Solicitou lembrete',
  product_inquiry: 'Pedido de medicamento 💊',
}

/**
 * Creates a notification for critical chatbot intents (PIX, human, complaint, reminder)
 * Uses admin client to bypass RLS since this runs from webhook context
 */
export async function createIntentNotificationDB(params: {
  pharmacyId: string
  conversationId: string
  customerName: string | null
  intent: string
  messagePreview: string
}): Promise<void> {
  const supabase = createAdminClient()

  const label = INTENT_LABELS[params.intent] || params.intent
  const name = params.customerName || 'Cliente'
  const title = `${label} - ${name}`
  const message = params.messagePreview.length > 100
    ? params.messagePreview.slice(0, 100) + '...'
    : params.messagePreview

  const { error } = await supabase
    .from('notifications')
    .insert({
      pharmacy_id: params.pharmacyId,
      type: 'whatsapp_message' as const,
      title,
      message,
      link: `/dashboard/whatsapp?conversationId=${params.conversationId}`,
      read: false,
    })

  if (error) {
    console.error('[DB] Error creating intent notification:', error)
  } else {
    console.log(`[DB] Intent notification created: ${title}`)
  }
}

/**
 * Creates a conversation for a customer when they are registered
 * Returns the conversation ID if successful, null otherwise
 */
export async function createConversationForCustomerDB(
  pharmacyId: string,
  customerId: string,
  phoneNumber: string,
  customerName: string
): Promise<string | null> {
  console.log('[DB] createConversationForCustomerDB called:', { pharmacyId, customerId, phoneNumber, customerName })

  const supabase = createAdminClient()

  // Normalize phone number with 9th digit for Brazilian mobiles
  const normalizedPhone = normalizeBrazilianPhone(phoneNumber)

  if (!normalizedPhone) {
    console.log('[DB] No valid phone number provided, skipping conversation creation')
    return null
  }
  console.log('[DB] Phone normalized:', phoneNumber, '->', normalizedPhone)

  // Check if conversation already exists
  const { data: existing } = await supabase
    .from('conversations')
    .select('id')
    .eq('pharmacy_id', pharmacyId)
    .eq('phone_number', normalizedPhone)
    .single()

  if (existing) {
    console.log('[DB] Conversation already exists for this phone:', existing.id)
    // Update customer_id if not set
    await supabase
      .from('conversations')
      .update({ customer_id: customerId, customer_name: customerName })
      .eq('id', existing.id)
    return existing.id
  }

  // Create new conversation
  const { data: inserted, error } = await supabase
    .from('conversations')
    .insert({
      pharmacy_id: pharmacyId,
      customer_id: customerId,
      phone_number: normalizedPhone,
      customer_name: customerName,
      unread_count: 0,
    })
    .select('id')
    .single()

  if (error) {
    console.error('[DB] Error creating conversation for customer:', error)
    return null
  }

  console.log('[DB] Created conversation for customer:', inserted?.id)
  return inserted?.id || null
}
