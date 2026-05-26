import { NextRequest, NextResponse } from 'next/server'
import type {
  EvolutionWebhookPayload,
  ConnectionUpdateData,
  QRCodeUpdateData,
  MessageUpsertData,
  MessageUpdateData,
} from '@/lib/whatsapp/webhook-handlers/types'
import { handleConnectionUpdate, handleQRCodeUpdate } from '@/lib/whatsapp/webhook-handlers/connection'
import { handleMessageUpsert } from '@/lib/whatsapp/webhook-handlers/message-upsert'
import { handleMessageUpdate } from '@/lib/whatsapp/webhook-handlers/message-update'

export const runtime = 'nodejs'

/**
 * POST /api/whatsapp/webhook
 * Recebe eventos da Evolution API (QR Code, Connection, Messages)
 */
export async function POST(request: NextRequest) {
  console.log('[Webhook] ========== POST RECEBIDO ==========')
  console.log('[Webhook] Timestamp:', new Date().toISOString())

  let rawBody: string | null = null

  try {
    rawBody = await request.text()
    const payload: EvolutionWebhookPayload = JSON.parse(rawBody)

    console.log('[Webhook] PAYLOAD COMPLETO:', JSON.stringify(payload, null, 2))

    const rawEvent = payload.event || ''
    const eventName = rawEvent.toLowerCase().replace(/_/g, '.')

    console.log(`[Webhook] Evento original: ${rawEvent} | Normalizado: ${eventName}`)

    switch (eventName) {
      case 'connection.update':
        await handleConnectionUpdate(payload.instance, payload.data as unknown as ConnectionUpdateData)
        break

      case 'qrcode.updated':
        await handleQRCodeUpdate(payload.instance, payload.data as unknown as QRCodeUpdateData)
        break

      case 'messages.upsert': {
        const messages = Array.isArray(payload.data) ? payload.data : [payload.data]
        console.log(`[Webhook] Processando ${messages.length} mensagem(ns)`)
        for (const msgData of messages) {
          await handleMessageUpsert(payload.instance, msgData as unknown as MessageUpsertData)
        }
        break
      }

      case 'messages.update': {
        const updates = Array.isArray(payload.data) ? payload.data : [payload.data]
        console.log(`[Webhook] Processando ${updates.length} atualizacao(oes) de status`)
        for (const updateData of updates) {
          await handleMessageUpdate(payload.instance, updateData as unknown as MessageUpdateData)
        }
        break
      }

      default:
        console.log(`[Webhook] Evento nao tratado: ${payload.event} (normalizado: ${eventName})`)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[Webhook] ========== ERRO ==========')
    console.error('[Webhook] Erro ao processar evento:', error)
    if (rawBody) {
      console.error('[Webhook] Raw body que causou erro:', rawBody.slice(0, 1000))
    }
    return NextResponse.json({ error: 'Erro ao processar webhook' }, { status: 500 })
  }
}

/**
 * GET /api/whatsapp/webhook - Diagnostico
 */
export async function GET() {
  const webhookUrl = process.env.EVOLUTION_WEBHOOK_URL || 'NAO CONFIGURADO'
  const evolutionUrl = process.env.EVOLUTION_API_URL || 'NAO CONFIGURADO'
  const instanceName = process.env.EVOLUTION_INSTANCE_NAME || 'NAO CONFIGURADO'

  return NextResponse.json({
    status: 'ok',
    message: 'Webhook endpoint is active',
    timestamp: new Date().toISOString(),
    diagnostics: {
      webhookUrl,
      webhookUrlHasSpace: webhookUrl.startsWith(' ') || webhookUrl.includes('= '),
      evolutionUrl,
      instanceName,
      expectedWebhookEndpoint: `${webhookUrl}/api/whatsapp/webhook`,
    },
  })
}
