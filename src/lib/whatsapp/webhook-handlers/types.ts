/**
 * Webhook event types from Evolution API
 */

export interface EvolutionWebhookPayload {
  event: string
  instance: string
  data: Record<string, unknown>
  sender?: string
}

export interface ConnectionUpdateData {
  state: 'open' | 'close' | 'connecting'
  statusReason?: number
}

export interface QRCodeUpdateData {
  qrcode: {
    base64: string
    code: string
  }
}

export interface MessageUpsertData {
  key: {
    remoteJid: string
    fromMe: boolean
    id: string
    participant?: string
  }
  pushName?: string
  message?: {
    conversation?: string
    extendedTextMessage?: {
      text: string
    }
  }
  messageType?: string
  messageTimestamp?: number
}

export interface MessageUpdateData {
  key: {
    remoteJid: string
    fromMe: boolean
    id: string
  }
  update: {
    status: number
  }
}
