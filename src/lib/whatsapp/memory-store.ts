/**
 * In-Memory Storage for WhatsApp Conversations and Messages
 *
 * This is a simple MVP implementation that stores data in RAM.
 * Data is lost when the server restarts.
 *
 * For production with persistence, replace this with database calls.
 */

export interface Conversation {
  id: string
  pharmacyId: string
  phoneNumber: string
  customerName: string | null
  lastMessage: string | null
  lastMessageAt: Date | null
  unreadCount: number
  createdAt: Date
  updatedAt: Date
}

export interface Message {
  id: string
  pharmacyId: string
  conversationId: string
  sender: string
  content: string
  messageType: string
  direction: 'incoming' | 'outgoing'
  whatsappMessageId: string | null
  sentAt: Date
  readAt: Date | null
  createdAt: Date
}

// In-memory stores
const conversations = new Map<string, Conversation>()
const messages = new Map<string, Message[]>() // conversationId -> messages[]
const conversationsByPharmacy = new Map<string, Set<string>>() // pharmacyId -> conversationIds[]

/**
 * Generate a simple unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Add or update a conversation
 */
export function upsertConversation(data: {
  pharmacyId: string
  phoneNumber: string
  customerName?: string | null
  lastMessage?: string | null
  lastMessageAt?: Date
}): Conversation {
  // Find existing conversation by pharmacy + phone
  let conversation: Conversation | undefined

  for (const conv of conversations.values()) {
    if (
      conv.pharmacyId === data.pharmacyId &&
      conv.phoneNumber === data.phoneNumber
    ) {
      conversation = conv
      break
    }
  }

  if (conversation) {
    // Update existing
    conversation.customerName = data.customerName ?? conversation.customerName
    conversation.lastMessage = data.lastMessage ?? conversation.lastMessage
    conversation.lastMessageAt = data.lastMessageAt ?? conversation.lastMessageAt
    conversation.updatedAt = new Date()

    conversations.set(conversation.id, conversation)
  } else {
    // Create new
    const newConversation: Conversation = {
      id: generateId(),
      pharmacyId: data.pharmacyId,
      phoneNumber: data.phoneNumber,
      customerName: data.customerName ?? null,
      lastMessage: data.lastMessage ?? null,
      lastMessageAt: data.lastMessageAt ?? null,
      unreadCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    conversations.set(newConversation.id, newConversation)

    // Index by pharmacy
    if (!conversationsByPharmacy.has(data.pharmacyId)) {
      conversationsByPharmacy.set(data.pharmacyId, new Set())
    }
    conversationsByPharmacy.get(data.pharmacyId)!.add(newConversation.id)

    conversation = newConversation
  }

  return conversation
}

/**
 * Get all conversations for a pharmacy
 */
export function getConversationsByPharmacy(pharmacyId: string): Conversation[] {
  const conversationIds = conversationsByPharmacy.get(pharmacyId)
  if (!conversationIds) return []

  const result: Conversation[] = []
  for (const id of conversationIds) {
    const conv = conversations.get(id)
    if (conv) {
      result.push(conv)
    }
  }

  // Sort by last message time (most recent first)
  return result.sort((a, b) => {
    const timeA = a.lastMessageAt?.getTime() ?? 0
    const timeB = b.lastMessageAt?.getTime() ?? 0
    return timeB - timeA
  })
}

/**
 * Get a specific conversation by ID
 */
export function getConversationById(conversationId: string): Conversation | null {
  return conversations.get(conversationId) ?? null
}

/**
 * Add a message to a conversation
 */
export function addMessage(data: {
  pharmacyId: string
  conversationId: string
  sender: string
  content: string
  messageType?: string
  direction: 'incoming' | 'outgoing'
  whatsappMessageId?: string | null
  sentAt?: Date
}): Message {
  const message: Message = {
    id: generateId(),
    pharmacyId: data.pharmacyId,
    conversationId: data.conversationId,
    sender: data.sender,
    content: data.content,
    messageType: data.messageType ?? 'text',
    direction: data.direction,
    whatsappMessageId: data.whatsappMessageId ?? null,
    sentAt: data.sentAt ?? new Date(),
    readAt: data.direction === 'outgoing' ? new Date() : null,
    createdAt: new Date(),
  }

  // Add to messages array
  if (!messages.has(data.conversationId)) {
    messages.set(data.conversationId, [])
  }
  messages.get(data.conversationId)!.push(message)

  // Update conversation
  const conversation = conversations.get(data.conversationId)
  if (conversation) {
    conversation.lastMessage = data.content
    conversation.lastMessageAt = message.sentAt
    conversation.updatedAt = new Date()

    // Increment unread count for incoming messages
    if (data.direction === 'incoming') {
      conversation.unreadCount++
    }

    conversations.set(conversation.id, conversation)
  }

  return message
}

/**
 * Get all messages for a conversation
 */
export function getMessagesByConversation(conversationId: string): Message[] {
  return messages.get(conversationId) ?? []
}

/**
 * Mark messages as read
 */
export function markMessagesAsRead(conversationId: string): void {
  const conversationMessages = messages.get(conversationId)
  if (!conversationMessages) return

  const now = new Date()
  conversationMessages.forEach((msg) => {
    if (msg.direction === 'incoming' && !msg.readAt) {
      msg.readAt = now
    }
  })

  // Reset unread count
  const conversation = conversations.get(conversationId)
  if (conversation) {
    conversation.unreadCount = 0
    conversations.set(conversationId, conversation)
  }
}

/**
 * Clear all data (useful for testing or logout)
 */
export function clearAll(): void {
  conversations.clear()
  messages.clear()
  conversationsByPharmacy.clear()
}

/**
 * Get statistics (for debugging)
 */
export function getStats() {
  return {
    totalConversations: conversations.size,
    totalMessages: Array.from(messages.values()).reduce(
      (sum, msgs) => sum + msgs.length,
      0
    ),
    pharmacies: conversationsByPharmacy.size,
  }
}
