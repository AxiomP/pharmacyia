/**
 * Evolution API - Webhook configuration
 */

import { evolutionFetch, EVOLUTION_INSTANCE_NAME, type EvolutionResponse } from './client'

/**
 * Configura webhook para receber mensagens
 */
export async function setWebhook(
  webhookUrl: string,
  instanceName?: string
): Promise<EvolutionResponse<void>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME

  return evolutionFetch<void>(`/webhook/set/${name}`, {
    method: 'POST',
    body: JSON.stringify({
      webhook: {
        enabled: true,
        url: webhookUrl,
        webhookByEvents: false,
        events: [
          'MESSAGES_UPSERT',
          'MESSAGES_UPDATE',
          'CONNECTION_UPDATE',
          'QRCODE_UPDATED',
        ],
      },
    }),
  })
}
