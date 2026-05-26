/**
 * Evolution API Client - Core HTTP layer
 * Handles all communication with Evolution API
 */

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080'
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || ''

export const EVOLUTION_INSTANCE_NAME = process.env.EVOLUTION_INSTANCE_NAME || 'pharmacy'

export interface EvolutionResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

export interface InstanceInfo {
  instance: {
    instanceName: string
    status: string
    owner?: string
  }
  qrcode?: {
    base64: string
    code: string
  }
}

export interface ConnectionState {
  instance: {
    instanceName: string
    state: 'open' | 'close' | 'connecting'
  }
}

export interface QRCodeResponse {
  base64: string
  code: string
}

/**
 * Faz requisicao para a Evolution API com timeout
 */
export async function evolutionFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<EvolutionResponse<T>> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 10000)

  try {
    const url = `${EVOLUTION_API_URL}${endpoint}`
    console.log(`[Evolution API] ${options.method || 'GET'} ${url}`)

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'apikey': EVOLUTION_API_KEY,
        ...options.headers,
      },
    })

    clearTimeout(timeoutId)
    const data = await response.json()

    if (!response.ok) {
      console.error(`[Evolution API] Error:`, data)
      const errorMessage = extractErrorMessage(data, response.status)
      return { success: false, error: errorMessage }
    }

    console.log(`[Evolution API] Success:`, JSON.stringify(data).slice(0, 200))
    return { success: true, data }
  } catch (error) {
    clearTimeout(timeoutId)

    if (error instanceof Error && error.name === 'AbortError') {
      console.error(`[Evolution API] Timeout apos 10 segundos`)
      return { success: false, error: 'Timeout: Evolution API nao respondeu em 10 segundos' }
    }

    console.error(`[Evolution API] Fetch error:`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro de conexao com Evolution API',
    }
  }
}

function extractErrorMessage(data: Record<string, unknown>, status: number): string {
  const response = data.response as Record<string, unknown> | undefined
  if (response?.message) {
    return Array.isArray(response.message)
      ? response.message.join(', ')
      : String(response.message)
  }
  if (data.message) {
    return Array.isArray(data.message)
      ? data.message.join(', ')
      : String(data.message)
  }
  if (data.error && data.error !== 'Bad Request') {
    return String(data.error)
  }
  return `HTTP ${status}`
}
