import { Database } from '@/types/database'

type Pharmacy = Database['public']['Tables']['pharmacies']['Row']

export type SubscriptionStatus = 'trial' | 'active' | 'expired' | 'cancelled'

export interface SubscriptionInfo {
  status: SubscriptionStatus
  plan: string | null
  trialEndsAt: Date | null
  subscriptionEndsAt: Date | null
  daysRemaining: number
  canAccessDashboard: boolean
}

export const PLANS = {
  basic: {
    id: 'basic',
    name: 'Plano Básico',
    price: 97,
    features: [
      'Até 1.000 clientes',
      'Gestão de vendas e estoque',
      'WhatsApp integrado',
      'Chatbot básico',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Pharmacy.AI',
    price: 129.90,
    features: [
      'Clientes ilimitados',
      'Todos os recursos do Básico',
      'IA de recompra automática',
      'Relatórios avançados',
      'Suporte prioritário',
    ],
  },
} as const

export type PlanId = keyof typeof PLANS

/**
 * Verifica se a farmácia pode acessar o dashboard
 * Em desenvolvimento, sempre permite acesso para facilitar testes
 */
export function canAccessDashboard(pharmacy: Pharmacy): boolean {
  // Em desenvolvimento, sempre permite acesso
  if (process.env.NODE_ENV === 'development') {
    return true
  }

  const now = new Date()

  // Trial ainda válido
  if (pharmacy.status === 'active' || pharmacy.subscription_plan === 'premium') {
    if (!pharmacy.subscription_ends_at) return true; // Liberação de segurança
    return new Date(pharmacy.subscription_ends_at) > now
  }

  // 2. Fallback: Trial ainda válido
  if (pharmacy.status === 'trial' && pharmacy.trial_ends_at) {
    return new Date(pharmacy.trial_ends_at) > now
  }

  return false
}

/**
 * Obtém informações completas sobre a assinatura da farmácia
 */
export function getSubscriptionInfo(pharmacy: Pharmacy): SubscriptionInfo {
  const now = new Date()
  let status: SubscriptionStatus = 'expired'
  let daysRemaining = 0
  let endDate: Date | null = null

  // Verificar trial
  if (pharmacy.status === 'trial' && pharmacy.trial_ends_at) {
    const trialEnd = new Date(pharmacy.trial_ends_at)
    if (trialEnd > now) {
      status = 'trial'
      endDate = trialEnd
      daysRemaining = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    }
  }

  // Verificar assinatura ativa
  if (pharmacy.status === 'active' && pharmacy.subscription_ends_at) {
    const subscriptionEnd = new Date(pharmacy.subscription_ends_at)
    if (subscriptionEnd > now) {
      status = 'active'
      endDate = subscriptionEnd
      daysRemaining = Math.ceil((subscriptionEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    }
  }

  // Verificar cancelamento
  if (pharmacy.status === 'cancelled') {
    status = 'cancelled'
  }

  return {
    status,
    plan: pharmacy.subscription_plan,
    trialEndsAt: pharmacy.trial_ends_at ? new Date(pharmacy.trial_ends_at) : null,
    subscriptionEndsAt: pharmacy.subscription_ends_at ? new Date(pharmacy.subscription_ends_at) : null,
    daysRemaining,
    canAccessDashboard: canAccessDashboard(pharmacy),
  }
}

/**
 * Verifica se o trial está próximo de expirar (últimos 7 dias)
 */
export function isTrialExpiringSoon(pharmacy: Pharmacy): boolean {
  if (pharmacy.status !== 'trial' || !pharmacy.trial_ends_at) {
    return false
  }

  const now = new Date()
  const trialEnd = new Date(pharmacy.trial_ends_at)
  const daysRemaining = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

  return daysRemaining <= 7 && daysRemaining > 0
}

/**
 * Formata o preço em BRL
 */
export function formatPrice(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

/**
 * Calcula a data de término da assinatura (30 dias após início)
 */
export function calculateSubscriptionEndDate(startDate: Date = new Date()): Date {
  const endDate = new Date(startDate)
  endDate.setDate(endDate.getDate() + 30)
  return endDate
}
