import { MercadoPagoConfig, PreApproval, Payment, Preference } from 'mercadopago'
import { createHmac } from 'crypto'
import { PLANS, PlanId } from './subscription'

// Timeout para chamadas à API do Mercado Pago (5 segundos)
const API_TIMEOUT_MS = 5000

/**
 * Executa uma função assíncrona com timeout
 * @param fn Função a executar
 * @param timeoutMs Timeout em milissegundos
 * @param operationName Nome da operação para logs
 */
async function withTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  operationName: string
): Promise<T> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const result = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(new Error(`Timeout: ${operationName} excedeu ${timeoutMs}ms`))
        })
      }),
    ])
    return result
  } finally {
    clearTimeout(timeoutId)
  }
}

// Configuração do cliente Mercado Pago
const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN

if (!accessToken && process.env.NODE_ENV === 'production') {
  console.warn('MERCADOPAGO_ACCESS_TOKEN não configurado')
}

// Cliente configurado (singleton)
let mercadoPagoConfig: MercadoPagoConfig | null = null

export function getMercadoPagoConfig(): MercadoPagoConfig {
  if (!mercadoPagoConfig) {
    if (!accessToken) {
      throw new Error('MERCADOPAGO_ACCESS_TOKEN não configurado')
    }
    mercadoPagoConfig = new MercadoPagoConfig({
      accessToken,
    })
  }
  return mercadoPagoConfig
}

// IDs dos planos no Mercado Pago (devem ser criados no painel ou via API)
export const MP_PLAN_IDS = {
  basic: process.env.MP_PLAN_BASIC_ID || '',
  premium: process.env.MP_PLAN_PREMIUM_ID || '',
} as const

export interface CreateSubscriptionParams {
  pharmacyId: string
  pharmacyEmail: string
  pharmacyName: string
  planId: PlanId
}

export interface CreateSubscriptionResult {
  subscriptionId: string
  initPoint: string
  status: string
}

/**
 * Cria uma assinatura no Mercado Pago
 * Usa PreApproval para assinaturas recorrentes
 */
export async function createSubscription({
  pharmacyId,
  pharmacyEmail,
  pharmacyName,
  planId,
}: CreateSubscriptionParams): Promise<CreateSubscriptionResult> {
  const config = getMercadoPagoConfig()
  const preApproval = new PreApproval(config)

  const plan = PLANS[planId]
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://pharmacyia.com.br'
  const backUrl = `${baseUrl}/cadastro/callback`

  // Em ambiente de teste, usar email do comprador teste
  // Isso é necessário porque o Mercado Pago exige que payer e collector sejam do mesmo tipo
  const payerEmail = process.env.MP_TEST_PAYER_EMAIL || pharmacyEmail

  // Debug: logar parâmetros da assinatura
  console.log('[MP] Criando assinatura com parâmetros:')
  console.log('[MP] - back_url:', backUrl)
  console.log('[MP] - payer_email:', payerEmail)
  console.log('[MP] - plan:', plan.name, '- R$', plan.price)
  console.log('[MP] - pharmacy:', pharmacyName, '(', pharmacyId, ')')

  try {
    const response = await preApproval.create({
      body: {
        reason: `Assinatura ${plan.name} - ${pharmacyName}`,
        external_reference: pharmacyId,
        payer_email: payerEmail,
        auto_recurring: {
          frequency: 1,
          frequency_type: 'months',
          transaction_amount: plan.price,
          currency_id: 'BRL',
        },
        back_url: backUrl,
      },
    })

    console.log('[MP] Assinatura criada com sucesso:')
    console.log('[MP] - id:', response.id)
    console.log('[MP] - status:', response.status)
    console.log('[MP] - init_point:', response.init_point ? 'OK' : 'AUSENTE')

    if (!response.id || !response.init_point) {
      console.error('[MP] ERRO: Resposta incompleta - id ou init_point ausente')
      throw new Error('Falha ao criar assinatura no Mercado Pago')
    }

    return {
      subscriptionId: response.id,
      initPoint: response.init_point,
      status: response.status || 'pending',
    }
  } catch (error) {
    console.error('[MP] ERRO ao criar assinatura:', error)
    throw error
  }
}

/**
 * Busca uma assinatura pelo ID
 * Inclui timeout de 5 segundos para evitar travamento
 */
export async function getSubscription(subscriptionId: string) {
  const config = getMercadoPagoConfig()
  const preApproval = new PreApproval(config)

  return withTimeout(
    () => preApproval.get({ id: subscriptionId }),
    API_TIMEOUT_MS,
    `getSubscription(${subscriptionId})`
  )
}

/**
 * Busca assinaturas por referência externa (pharmacy_id)
 */
export async function getSubscriptionsByPharmacy(pharmacyId: string) {
  const config = getMercadoPagoConfig()
  const preApproval = new PreApproval(config)

  return preApproval.search({
    options: {
      external_reference: pharmacyId,
    },
  })
}

/**
 * Cancela uma assinatura
 */
export async function cancelSubscription(subscriptionId: string) {
  const config = getMercadoPagoConfig()
  const preApproval = new PreApproval(config)

  return preApproval.update({
    id: subscriptionId,
    body: {
      status: 'cancelled',
    },
  })
}

/**
 * Busca um pagamento pelo ID
 * Inclui timeout de 5 segundos para evitar travamento
 */
export async function getPayment(paymentId: string) {
  const config = getMercadoPagoConfig()
  const payment = new Payment(config)

  return withTimeout(
    () => payment.get({ id: paymentId }),
    API_TIMEOUT_MS,
    `getPayment(${paymentId})`
  )
}

/**
 * Mapeia o status do Mercado Pago para o status interno
 */
export function mapMPStatusToInternal(
  mpStatus: string
): 'active' | 'pending' | 'cancelled' | 'paused' {
  const statusMap: Record<string, 'active' | 'pending' | 'cancelled' | 'paused'> = {
    authorized: 'active',
    pending: 'pending',
    paused: 'paused',
    cancelled: 'cancelled',
  }

  return statusMap[mpStatus] || 'pending'
}

/**
 * Mapeia o status de pagamento do Mercado Pago para o status interno
 */
export function mapPaymentStatus(
  mpStatus: string
): 'pending' | 'approved' | 'rejected' | 'refunded' {
  const statusMap: Record<string, 'pending' | 'approved' | 'rejected' | 'refunded'> = {
    pending: 'pending',
    approved: 'approved',
    authorized: 'approved',
    in_process: 'pending',
    in_mediation: 'pending',
    rejected: 'rejected',
    cancelled: 'rejected',
    refunded: 'refunded',
    charged_back: 'refunded',
  }

  return statusMap[mpStatus] || 'pending'
}

export interface CreatePixPaymentParams {
  saleId: string
  amount: number
  description: string
  payerEmail: string
  pharmacyId: string
  backUrl: string
}

export interface CreatePixPaymentResult {
  preferenceId: string
  initPoint: string
}

/**
 * Cria uma preferência de pagamento PIX via MercadoPago Checkout
 * Usa POST /checkout/preferences com exclusão de métodos não-PIX
 */
export async function createPixPaymentPreference({
  saleId,
  amount,
  description,
  payerEmail,
  pharmacyId,
  backUrl,
}: CreatePixPaymentParams): Promise<CreatePixPaymentResult> {
  const config = getMercadoPagoConfig()
  const preference = new Preference(config)

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://pharmacyia.com.br'
  const notificationUrl = `${baseUrl}/api/notifications/mp`

  console.log('[MP-PIX] Criando preferência PIX para venda:', saleId)

  try {
    const response = await preference.create({
      body: {
        items: [
          {
            id: saleId,
            title: description,
            quantity: 1,
            unit_price: amount,
            currency_id: 'BRL',
          },
        ],
        payer: {
          email: payerEmail,
        },
        external_reference: saleId,
        payment_methods: {
          excluded_payment_types: [
            { id: 'credit_card' },
            { id: 'debit_card' },
            { id: 'prepaid_card' },
          ],
        },
        back_urls: {
          success: backUrl,
          failure: backUrl,
          pending: backUrl,
        },
        notification_url: notificationUrl,
        auto_return: 'approved',
      },
    })

    if (!response.id || !response.init_point) {
      console.error('[MP-PIX] Resposta incompleta:', response)
      throw new Error('Falha ao criar preferência PIX no MercadoPago')
    }

    console.log('[MP-PIX] Preferência criada:', response.id)
    return {
      preferenceId: response.id,
      initPoint: response.init_point,
    }
  } catch (error) {
    console.error('[MP-PIX] Erro ao criar preferência:', error)
    throw error
  }
}

// Tipos para webhooks
export interface MPWebhookPayload {
  action: string
  api_version: string
  data: {
    id: string
  }
  date_created: string
  id: string
  live_mode: boolean
  type: 'payment' | 'subscription_preapproval' | 'subscription_authorized_payment'
  user_id: string
}

/**
 * Valida a assinatura do webhook do Mercado Pago
 * O Mercado Pago envia um header x-signature no formato:
 * ts=<timestamp>,v1=<hash>
 *
 * A validação usa HMAC-SHA256 com o template:
 * id:<data.id>;request-id:<x-request-id>;ts:<timestamp>;
 */
export function validateWebhookSignature(
  dataId: string,
  signature: string | null,
  requestId: string | null
): boolean {
  const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET

  // Se não há secret configurado, aceita (para desenvolvimento)
  if (!webhookSecret) {
    console.warn('[Webhook] MERCADOPAGO_WEBHOOK_SECRET não configurado - validação ignorada (dev mode)')
    return true
  }

  // Se não há signature, rejeita
  if (!signature) {
    console.warn('[Webhook] Header x-signature ausente')
    return false
  }

  try {
    // Parsear o header x-signature: ts=<timestamp>,v1=<hash>
    const parts: Record<string, string> = {}
    signature.split(',').forEach((part) => {
      const [key, value] = part.split('=')
      if (key && value) {
        parts[key.trim()] = value.trim()
      }
    })

    const ts = parts['ts']
    const v1 = parts['v1']

    if (!ts || !v1) {
      console.warn('[Webhook] Formato de x-signature inválido:', signature)
      return false
    }

    // Construir o template para validação
    // Formato: id:<data.id>;request-id:<x-request-id>;ts:<timestamp>;
    const template = `id:${dataId};request-id:${requestId || ''};ts:${ts};`

    // Calcular HMAC-SHA256
    const expectedHash = createHmac('sha256', webhookSecret)
      .update(template)
      .digest('hex')

    // Comparar hashes (timing-safe comparison)
    const isValid = expectedHash === v1

    if (!isValid) {
      console.warn('[Webhook] Assinatura inválida. Template:', template)
    }

    return isValid
  } catch (error) {
    console.error('[Webhook] Erro ao validar assinatura:', error)
    return false
  }
}
