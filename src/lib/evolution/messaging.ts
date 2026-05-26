/**
 * Evolution API - Message sending
 * Text messages with retry and connection recovery
 */

import { evolutionFetch, EVOLUTION_INSTANCE_NAME, type EvolutionResponse } from './client'
import { isConnectedWithRetry } from './instance'
import { phoneToJid } from '@/lib/whatsapp/phone-utils'

/**
 * Envia uma mensagem de texto
 */
export async function sendTextMessage(
  to: string,
  text: string,
  instanceName?: string,
): Promise<EvolutionResponse<{ key: { id: string } }>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  const recipient = to.includes('@') ? to : phoneToJid(to)

  console.log(`[Evolution] Tentando envio direto para JID: ${recipient}`)

  try {
    const response = await evolutionFetch<{ key: { id: string } }>(
      `/message/sendText/${name}`,
      {
        method: 'POST',
        body: JSON.stringify({ number: recipient, text }),
      }
    )

    if (!response.success) {
      console.error(`[Evolution] Erro reportado pela API:`, response.error)
    }

    console.log(`[DEBUG] Resposta completa da Evolution:`, JSON.stringify(response))
    return response
  } catch (error) {
    console.error(`[Evolution API Error] Falha critica ao enviar para ${recipient}:`, error)
    return { success: false, error: 'Falha de Conexao' }
  }
}

/**
 * Envia mensagem com verificacao de conexao e retry automatico
 */
export async function sendTextMessageWithRetry(
  to: string,
  text: string,
  instanceName?: string,
  maxRetries: number = 5
): Promise<EvolutionResponse<{ key: { id: string } }>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[Evolution] Tentativa ${attempt}/${maxRetries} de enviar mensagem`)

    if (attempt > 1) {
      const { connected, state } = await isConnectedWithRetry(name, 3, 1000)
      if (!connected) {
        console.log(`[Evolution] Conexao nao esta aberta (state: ${state}), aguardando ${attempt * 2}s...`)
        await new Promise(resolve => setTimeout(resolve, 2000 * attempt))
        continue
      }

      const stabilityWait = 1000 + (attempt * 500)
      console.log(`[Evolution] Conexao aberta, aguardando ${stabilityWait}ms para estabilizar...`)
      await new Promise(resolve => setTimeout(resolve, stabilityWait))

      const { connected: stillConnected } = await isConnectedWithRetry(name, 1, 500)
      if (!stillConnected) {
        console.log(`[Evolution] Conexao perdida durante estabilizacao, tentando novamente...`)
        continue
      }
    }

    const result = await sendTextMessage(to, text, name)
    if (result.success) return result

    const isConnectionError =
      result.error?.toLowerCase().includes('connection closed') ||
      result.error?.toLowerCase().includes('not connected') ||
      result.error?.toLowerCase().includes('connection lost') ||
      result.error?.toLowerCase().includes('timeout') ||
      result.error === '1006'

    if (isConnectionError && attempt < maxRetries) {
      console.log(`[Evolution] Erro de conexao detectado, aguardando ${attempt}s antes de retry...`)
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt))
      continue
    }

    return result
  }

  return {
    success: false,
    error: 'Falha apos multiplas tentativas. Verifique a conexao do WhatsApp.',
  }
}

export interface ButtonOption {
  buttonId: string
  buttonText: { displayText: string }
  type: number
}

/**
 * Envia mensagem com botoes interativos
 */
export async function sendButtonMessage(
  to: string,
  bodyText: string,
  buttons: Array<{ id: string; text: string }>,
  footerText?: string,
  instanceName?: string,
): Promise<EvolutionResponse<{ key: { id: string } }>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  const recipient = to.includes('@') ? to : phoneToJid(to)

  const formattedButtons: ButtonOption[] = buttons.map((b, i) => ({
    buttonId: b.id,
    buttonText: { displayText: b.text },
    type: i + 1,
  }))

  console.log(`[Evolution] Enviando mensagem com botoes para: ${recipient}`)

  return evolutionFetch<{ key: { id: string } }>(
    `/message/sendButtons/${name}`,
    {
      method: 'POST',
      body: JSON.stringify({
        number: recipient,
        buttonMessage: {
          text: bodyText,
          buttons: formattedButtons,
          footerText: footerText || '',
        },
      }),
    }
  )
}

/**
 * Envia mensagem com lista de opcoes
 */
export async function sendListMessage(
  to: string,
  title: string,
  description: string,
  buttonText: string,
  sections: Array<{
    title: string
    rows: Array<{ title: string; description?: string; rowId: string }>
  }>,
  instanceName?: string,
): Promise<EvolutionResponse<{ key: { id: string } }>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  const recipient = to.includes('@') ? to : phoneToJid(to)

  console.log(`[Evolution] Enviando mensagem com lista para: ${recipient}`)

  return evolutionFetch<{ key: { id: string } }>(
    `/message/sendList/${name}`,
    {
      method: 'POST',
      body: JSON.stringify({
        number: recipient,
        listMessage: {
          title,
          description,
          buttonText,
          footerText: '',
          sections,
        },
      }),
    }
  )
}
