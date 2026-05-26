import { z } from 'zod'

/**
 * Validation schemas for WhatsApp data
 * Follows the project standard pattern used in customer.ts, product.ts, etc.
 */

// ============================================================
// CONVERSATION SCHEMAS
// ============================================================

export const conversationSchema = z.object({
  pharmacy_id: z.string().uuid('ID da farmácia inválido'),
  customer_id: z.string().uuid('ID do cliente inválido').nullable().optional(),
  // FIX: Permitir phone_number vazio para casos de LID (números muito longos são transformados em vazio)
  phone_number: z.string()
    .max(20, 'Telefone muito longo')
    .transform(val => {
      // Se parecer com um LID (15+ dígitos), retorna string vazia
      const digits = val.replace(/\D/g, '');
      if (digits.length >= 15) return '';
      return val;
    })
    .refine(val => val === '' || val.length >= 10, {
      message: 'Telefone deve ter no mínimo 10 dígitos'
    }),
  customer_name: z.string().max(255, 'Nome muito longo').nullable().optional(),
  last_message: z.string().nullable().optional(),
  last_message_at: z.string().datetime('Data/hora inválida').nullable().optional(),
  unread_count: z.number().int('Contador deve ser inteiro').min(0, 'Contador não pode ser negativo').default(0),
  last_whatsapp_jid: z.string().nullable().optional(),
  whatsapp_lid: z.string().nullable().optional(),
  whatsapp_jids: z.array(z.string()).nullable().optional(),
})

export type ConversationInput = z.infer<typeof conversationSchema>

// ============================================================
// MESSAGE SCHEMAS
// ============================================================

export const messageSchema = z.object({
  pharmacy_id: z.string().uuid('ID da farmácia inválido'),
  conversation_id: z.string().uuid('ID da conversa inválido'),
  sender: z.string().max(50, 'Nome do remetente muito longo'),
  content: z.string().min(1, 'Mensagem não pode ser vazia'),
  message_type: z.enum(['text', 'image', 'audio', 'video', 'document', 'conversation'], {
    errorMap: () => ({ message: 'Tipo de mensagem inválido' }),
  }).default('text'),
  direction: z.enum(['incoming', 'outgoing'], {
    errorMap: () => ({ message: 'Direção deve ser incoming ou outgoing' }),
  }),
  whatsapp_message_id: z.string().max(255, 'ID da mensagem muito longo').nullable().optional(),
  sent_at: z.string().datetime('Data/hora inválida').optional(),
})

export type MessageInput = z.infer<typeof messageSchema>

// ============================================================
// WEBHOOK PAYLOAD SCHEMAS
// ============================================================

// Schema for messages.upsert webhook event
export const webhookMessageSchema = z.object({
  event: z.literal('messages.upsert'),
  instance: z.string().min(1, 'Instance name é obrigatório'),
  data: z.object({
    key: z.object({
      remoteJid: z.string(),
      fromMe: z.boolean(),
      id: z.string(),
    }),
    pushName: z.string().optional(),
    message: z.any(), // Complex Evolution API message structure
    messageType: z.string().optional(),
    messageTimestamp: z.number().optional(),
  }),
})

// Schema for connection.update webhook event
export const webhookConnectionSchema = z.object({
  event: z.literal('connection.update'),
  instance: z.string().min(1, 'Instance name é obrigatório'),
  data: z.object({
    state: z.enum(['open', 'close', 'connecting']),
    statusReason: z.number().optional(),
  }),
})

// Schema for qrcode.updated webhook event
export const webhookQRCodeSchema = z.object({
  event: z.literal('qrcode.updated'),
  instance: z.string().min(1, 'Instance name é obrigatório'),
  data: z.object({
    qrcode: z.object({
      base64: z.string(),
      code: z.string(),
    }),
  }),
})

// Union type for all webhook events
export const webhookPayloadSchema = z.discriminatedUnion('event', [
  webhookMessageSchema,
  webhookConnectionSchema,
  webhookQRCodeSchema,
])

export type WebhookMessagePayload = z.infer<typeof webhookMessageSchema>
export type WebhookConnectionPayload = z.infer<typeof webhookConnectionSchema>
export type WebhookQRCodePayload = z.infer<typeof webhookQRCodeSchema>
export type WebhookPayload = z.infer<typeof webhookPayloadSchema>
