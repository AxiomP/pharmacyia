'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Check, CreditCard, Loader2, AlertTriangle, Clock, CheckCircle } from 'lucide-react'
import { PLANS, PlanId, formatPrice, SubscriptionStatus } from '@/lib/subscription'

interface SubscriptionData {
  subscription: {
    status: SubscriptionStatus
    plan: typeof PLANS[PlanId] | null
    planId: string | null
    pharmacyStatus: string
    trialEndsAt: string | null
    subscriptionEndsAt: string | null
    daysRemaining: number
    canAccessDashboard: boolean
  }
  payments: Array<{
    id: string
    valor: number
    status: string
    paid_at: string | null
    created_at: string
    metodo: string | null
  }>
  plans: typeof PLANS
}

export function SubscriptionSettings() {
  const [data, setData] = useState<SubscriptionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [subscribing, setSubscribing] = useState<PlanId | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchSubscriptionData()
  }, [])

  async function fetchSubscriptionData() {
    try {
      const response = await fetch('/api/subscriptions')
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao carregar dados')
      }

      setData(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubscribe(planId: PlanId) {
    setSubscribing(planId)
    setError(null)

    try {
      const response = await fetch('/api/subscriptions/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ planId }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao criar assinatura')
      }

      // Redirecionar para checkout do Mercado Pago
      if (result.initPoint) {
        window.location.href = result.initPoint
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar assinatura')
    } finally {
      setSubscribing(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-pharmacy-blue" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-red-500" />
        <p className="text-red-500">{error}</p>
        <Button onClick={fetchSubscriptionData} className="mt-4">
          Tentar novamente
        </Button>
      </div>
    )
  }

  const { subscription, payments } = data!

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {/* Status Atual */}
      <Card>
        <CardHeader>
          <CardTitle>Plano Atual</CardTitle>
          <CardDescription>
            Gerencie sua assinatura e histórico de pagamentos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className={`rounded-lg p-6 ${getStatusBgColor(subscription.status)}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {getStatusIcon(subscription.status)}
                  <h3 className="text-2xl font-bold text-gray-900">
                    {getStatusTitle(subscription.status, subscription.plan?.name)}
                  </h3>
                </div>
                <p className="text-gray-600 mt-1">
                  {getStatusDescription(subscription.status)}
                </p>
                {subscription.daysRemaining > 0 && (
                  <p className="text-sm text-gray-500 mt-4">
                    {subscription.status === 'trial'
                      ? 'Seu período de teste termina em: '
                      : 'Próxima cobrança em: '}
                    <span className="font-semibold">
                      {subscription.daysRemaining} dias
                    </span>
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-gray-900">
                  {subscription.plan ? formatPrice(subscription.plan.price) : 'R$ 0'}
                </p>
                <p className="text-sm text-gray-600">por mês</p>
              </div>
            </div>

            {(subscription.status === 'trial' || subscription.status === 'expired') && (
              <div className="mt-6">
                <Button
                  onClick={() => handleSubscribe('premium')}
                  disabled={subscribing !== null}
                  className="w-full bg-pharmacy-blue hover:bg-pharmacy-blue/90"
                >
                  {subscribing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <CreditCard className="mr-2 h-4 w-4" />
                      Assinar Agora
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Escolher Plano */}
      {(subscription.status === 'trial' || subscription.status === 'expired') && (
        <Card>
          <CardHeader>
            <CardTitle>Escolha seu Plano</CardTitle>
            <CardDescription>
              Selecione o plano que melhor se adequa ao seu negócio
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-2">
              {/* Plano Básico */}
              <div className="border-2 rounded-lg p-6 hover:border-pharmacy-blue transition-colors">
                <h3 className="text-xl font-bold mb-2">{PLANS.basic.name}</h3>
                <div className="mb-4">
                  <span className="text-3xl font-bold">{formatPrice(PLANS.basic.price)}</span>
                  <span className="text-gray-600">/mês</span>
                </div>
                <ul className="space-y-3 mb-6">
                  {PLANS.basic.features.map((feature, index) => (
                    <li key={index} className="flex items-start">
                      <Check className="h-5 w-5 text-green-600 mr-2 flex-shrink-0 mt-0.5" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => handleSubscribe('basic')}
                  disabled={subscribing !== null}
                >
                  {subscribing === 'basic' ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    'Selecionar Plano'
                  )}
                </Button>
              </div>

              {/* Plano Premium */}
              <div className="border-2 border-pharmacy-blue rounded-lg p-6 relative bg-blue-50">
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-pharmacy-blue text-white px-3 py-1 rounded-full text-xs font-semibold">
                    RECOMENDADO
                  </span>
                </div>
                <h3 className="text-xl font-bold mb-2 text-primary">{PLANS.premium.name}</h3>
                <div className="mb-4">
                  <span className="text-3xl font-bold">{formatPrice(PLANS.premium.price)}</span>
                  <span className="text-gray-600">/mês</span>
                </div>
                <ul className="space-y-3 mb-6">
                  {PLANS.premium.features.map((feature, index) => (
                    <li key={index} className="flex items-start">
                      <Check className="h-5 w-5 text-green-600 mr-2 flex-shrink-0 mt-0.5" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full bg-pharmacy-blue hover:bg-pharmacy-blue/90"
                  onClick={() => handleSubscribe('premium')}
                  disabled={subscribing !== null}
                >
                  {subscribing === 'premium' ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    'Selecionar Plano'
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Histórico de Pagamentos */}
      <Card>
        <CardHeader>
          <CardTitle>Histórico de Pagamentos</CardTitle>
          <CardDescription>
            Veja todas as suas transações
          </CardDescription>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <CreditCard className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>Nenhum pagamento realizado ainda</p>
              <p className="text-sm mt-2">Seu histórico de pagamentos aparecerá aqui</p>
            </div>
          ) : (
            <div className="space-y-4">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div>
                    <p className="font-medium">
                      {formatPrice(payment.valor)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(payment.created_at).toLocaleDateString('pt-BR')}
                      {payment.metodo && ` - ${formatPaymentMethod(payment.metodo)}`}
                    </p>
                  </div>
                  <div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        payment.status === 'approved'
                          ? 'bg-green-100 text-green-700'
                          : payment.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {formatPaymentStatus(payment.status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function getStatusBgColor(status: SubscriptionStatus): string {
  switch (status) {
    case 'active':
      return 'bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200'
    case 'trial':
      return 'bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200'
    case 'expired':
    case 'cancelled':
      return 'bg-gradient-to-r from-red-50 to-orange-50 border border-red-200'
    default:
      return 'bg-gray-50 border border-gray-200'
  }
}

function getStatusIcon(status: SubscriptionStatus) {
  switch (status) {
    case 'active':
      return <CheckCircle className="h-6 w-6 text-green-600" />
    case 'trial':
      return <Clock className="h-6 w-6 text-blue-600" />
    case 'expired':
    case 'cancelled':
      return <AlertTriangle className="h-6 w-6 text-red-600" />
    default:
      return null
  }
}

function getStatusTitle(status: SubscriptionStatus, planName?: string): string {
  switch (status) {
    case 'active':
      return planName || 'Assinatura Ativa'
    case 'trial':
      return 'Período de Teste'
    case 'expired':
      return 'Assinatura Expirada'
    case 'cancelled':
      return 'Assinatura Cancelada'
    default:
      return 'Status Desconhecido'
  }
}

function getStatusDescription(status: SubscriptionStatus): string {
  switch (status) {
    case 'active':
      return 'Sua assinatura está ativa e você tem acesso a todos os recursos.'
    case 'trial':
      return 'Experimente gratuitamente por 30 dias todas as funcionalidades.'
    case 'expired':
      return 'Seu período de teste ou assinatura expirou. Assine para continuar usando.'
    case 'cancelled':
      return 'Sua assinatura foi cancelada. Assine novamente para ter acesso.'
    default:
      return ''
  }
}

function formatPaymentStatus(status: string): string {
  const statusMap: Record<string, string> = {
    approved: 'Aprovado',
    pending: 'Pendente',
    rejected: 'Rejeitado',
    refunded: 'Reembolsado',
  }
  return statusMap[status] || status
}

function formatPaymentMethod(method: string): string {
  const methodMap: Record<string, string> = {
    credit_card: 'Cartão de Crédito',
    debit_card: 'Cartão de Débito',
    pix: 'PIX',
    boleto: 'Boleto',
    account_money: 'Mercado Pago',
  }
  return methodMap[method] || method
}
