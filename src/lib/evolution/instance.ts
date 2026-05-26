/**
 * Evolution API - Instance lifecycle management
 * Create, connect, delete, QR code, connection state
 */

import {
  evolutionFetch,
  EVOLUTION_INSTANCE_NAME,
  type EvolutionResponse,
  type InstanceInfo,
  type ConnectionState,
  type QRCodeResponse,
} from './client'

export async function createInstance(
  instanceName?: string
): Promise<EvolutionResponse<InstanceInfo>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME

  return evolutionFetch<InstanceInfo>('/instance/create', {
    method: 'POST',
    body: JSON.stringify({
      instanceName: name,
      qrcode: true,
      integration: 'WHATSAPP-BAILEYS',
    }),
  })
}

export async function connectInstance(
  instanceName?: string
): Promise<EvolutionResponse<QRCodeResponse>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  return evolutionFetch<QRCodeResponse>(`/instance/connect/${name}`, { method: 'GET' })
}

export async function getConnectionState(
  instanceName?: string
): Promise<EvolutionResponse<ConnectionState>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  const result = await evolutionFetch<ConnectionState>(
    `/instance/connectionState/${name}`,
    { method: 'GET' }
  )
  console.log(`[Evolution] Connection state for ${name}:`, JSON.stringify(result))
  return result
}

export async function fetchInstance(
  instanceName?: string
): Promise<EvolutionResponse<InstanceInfo[]>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  return evolutionFetch<InstanceInfo[]>(
    `/instance/fetchInstances?instanceName=${name}`,
    { method: 'GET' }
  )
}

export async function logoutInstance(
  instanceName?: string
): Promise<EvolutionResponse<void>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  return evolutionFetch<void>(`/instance/logout/${name}`, { method: 'DELETE' })
}

export async function deleteInstance(
  instanceName?: string
): Promise<EvolutionResponse<void>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  return evolutionFetch<void>(`/instance/delete/${name}`, { method: 'DELETE' })
}

export async function isConnected(instanceName?: string): Promise<boolean> {
  const result = await getConnectionState(instanceName)
  return result.success && result.data?.instance?.state === 'open'
}

export async function isConnectedWithRetry(
  instanceName?: string,
  maxRetries: number = 3,
  initialDelayMs: number = 1000
): Promise<{ connected: boolean; state: string }> {
  let lastState = 'unknown'

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[Evolution] Checking connection (attempt ${attempt}/${maxRetries})...`)
    const result = await getConnectionState(instanceName)

    if (result.success && result.data?.instance?.state) {
      lastState = result.data.instance.state
      if (lastState === 'open') {
        console.log(`[Evolution] Connected on attempt ${attempt}`)
        return { connected: true, state: lastState }
      }
      if (lastState === 'connecting') {
        console.log(`[Evolution] State is 'connecting', waiting...`)
      }
    } else {
      console.log(`[Evolution] API call failed on attempt ${attempt}:`, result.error)
    }

    if (attempt < maxRetries) {
      const delayMs = initialDelayMs * Math.pow(2, attempt - 1)
      console.log(`[Evolution] Waiting ${delayMs}ms before retry...`)
      await new Promise(resolve => setTimeout(resolve, delayMs))
    }
  }

  console.log(`[Evolution] Connection check failed after ${maxRetries} attempts, last state: ${lastState}`)
  return { connected: false, state: lastState }
}

/**
 * Busca QR code existente SEM regenerar
 */
export async function fetchQrCode(
  instanceName?: string
): Promise<EvolutionResponse<QRCodeResponse | null>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME

  const stateResult = await getConnectionState(name)
  if (stateResult.success && stateResult.data?.instance?.state === 'open') {
    return { success: true, data: null }
  }

  const result = await evolutionFetch<Array<{ instance?: unknown; qrcode?: { base64: string; code: string } }>>(
    `/instance/fetchInstances?instanceName=${name}`,
    { method: 'GET' }
  )

  if (!result.success && result.error?.toLowerCase().includes('not found')) {
    console.log(`[Evolution] Instancia ${name} nao encontrada (404) - precisa recriar`)
    return { success: false, error: 'INSTANCE_NOT_FOUND', data: null }
  }

  const instanceData = Array.isArray(result.data) ? result.data[0] : result.data
  if (result.success && instanceData?.qrcode?.base64) {
    return {
      success: true,
      data: { base64: instanceData.qrcode.base64, code: instanceData.qrcode.code },
    }
  }

  return { success: true, data: null }
}

/**
 * Desconecta instancia limpando sessao completamente (logout + delete)
 */
export async function disconnectInstance(
  instanceName?: string
): Promise<EvolutionResponse<void>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  console.log(`[Evolution] Limpando instancia ${name} (delete completo)...`)

  try {
    await logoutInstance(name)
    console.log(`[Evolution] Logout OK para ${name}`)
  } catch (e) {
    console.log('[Evolution] Logout falhou (instancia pode nao existir):', e)
  }

  const deleteResult = await deleteInstance(name)
  if (deleteResult.success) {
    console.log(`[Evolution] Delete OK para ${name}`)
  } else {
    console.log(`[Evolution] Delete falhou (${deleteResult.error}) - continuando...`)
  }

  await new Promise(resolve => setTimeout(resolve, 1000))
  console.log(`[Evolution] Cleanup completo para ${name}`)
  return { success: true }
}

/**
 * Obtem ou cria uma instancia e retorna o QR Code
 */
export async function getOrCreateInstanceWithQR(
  instanceName?: string
): Promise<EvolutionResponse<QRCodeResponse>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME

  const connectionState = await getConnectionState(name)
  if (connectionState.success && connectionState.data?.instance?.state === 'open') {
    console.log(`[Evolution] Instancia ${name} ja conectada`)
    return { success: true, data: undefined }
  }

  const fetchResult = await fetchInstance(name)
  const fetchArr = Array.isArray(fetchResult.data) ? fetchResult.data : null
  const instanceExists = fetchResult.success && fetchArr !== null && fetchArr.length > 0

  if (!instanceExists) {
    console.log(`[Evolution] Instancia ${name} nao existe ou invalida, criando nova...`)
    await deleteInstance(name)
    await new Promise(resolve => setTimeout(resolve, 500))

    const createResult = await createInstance(name)
    if (!createResult.success) {
      return { success: false, error: createResult.error || 'Erro ao criar instancia' }
    }
    console.log(`[Evolution] Instancia ${name} criada com sucesso`)
  }

  console.log(`[Evolution] Conectando instancia ${name}...`)
  const connectResult = await connectInstance(name)

  if (!connectResult.success) {
    const errorStr = connectResult.error?.toLowerCase() || ''
    if (errorStr.includes('not found') || errorStr.includes('[object object]')) {
      console.log(`[Evolution] Erro ao conectar (${connectResult.error}), recriando instancia ${name}...`)
      await deleteInstance(name)
      await new Promise(resolve => setTimeout(resolve, 500))

      const createResult = await createInstance(name)
      if (!createResult.success) {
        return { success: false, error: createResult.error || 'Erro ao recriar instancia' }
      }
      return connectInstance(name)
    }
  }

  return connectResult
}

/**
 * Busca a foto de perfil de um contato do WhatsApp
 */
export async function fetchProfilePicture(
  phone: string,
  instanceName?: string
): Promise<EvolutionResponse<{ profilePictureUrl: string | null }>> {
  const name = instanceName || EVOLUTION_INSTANCE_NAME
  const jid = `${phone.replace(/\D/g, '')}@s.whatsapp.net`

  return evolutionFetch<{ profilePictureUrl: string | null }>(
    `/chat/fetchProfilePictureUrl/${name}`,
    { method: 'POST', body: JSON.stringify({ number: jid }) }
  )
}
