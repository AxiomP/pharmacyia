'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Check, AlertCircle, CreditCard, Loader2 } from 'lucide-react'
import { PLANS, PlanId, formatPrice } from '@/lib/subscription'

export default function AssinaturaExpiradaPage() {
  const [loading, setLoading] = useState<PlanId | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubscribe(planId: PlanId) {
    setLoading(planId)
    setError(null)

    try {
      const response = await fetch('/api/subscriptions/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ planId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao criar assinatura')
      }

      // Redirecionar para checkout do Mercado Pago
      if (data.initPoint) {
        window.location.href = data.initPoint
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar assinatura')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-yellow-100 mb-4">
            <AlertCircle className="h-8 w-8 text-yellow-600" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">
            Seu Período de Teste Expirou
          </h1>
          <p className="text-gray-300 text-lg max-w-2xl mx-auto">
            Para continuar utilizando o Pharmacy.IA e acessar todas as funcionalidades,
            escolha um plano abaixo e assine agora.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-900/50 border border-red-500 rounded-lg text-red-200 text-center">
            {error}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Plano Básico */}
          <Card className="bg-white/10 backdrop-blur border-white/20">
            <CardHeader>
              <CardTitle className="text-white text-2xl">
                {PLANS.basic.name}
              </CardTitle>
              <CardDescription className="text-gray-300">
                Ideal para farmácias em crescimento
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-6">
                <span className="text-4xl font-bold text-white">
                  {formatPrice(PLANS.basic.price)}
                </span>
                <span className="text-gray-300">/mês</span>
              </div>

              <ul className="space-y-3 mb-8">
                {PLANS.basic.features.map((feature, index) => (
                  <li key={index} className="flex items-start text-gray-200">
                    <Check className="h-5 w-5 text-green-400 mr-2 flex-shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button
                onClick={() => handleSubscribe('basic')}
                disabled={loading !== null}
                variant="outline"
                className="w-full border-white/30 text-white hover:bg-white/10"
              >
                {loading === 'basic' ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processando...
                  </>
                ) : (
                  <>
                    <CreditCard className="mr-2 h-4 w-4" />
                    Assinar Básico
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Plano Premium */}
          <Card className="bg-gradient-to-br from-pharmacy-blue/30 to-indigo-900/30 backdrop-blur border-pharmacy-blue/50 relative">
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
              <span className="bg-pharmacy-blue text-white px-4 py-1 rounded-full text-sm font-semibold">
                RECOMENDADO
              </span>
            </div>
            <CardHeader className="pt-8">
              <CardTitle className="text-white text-2xl">
                {PLANS.premium.name}
              </CardTitle>
              <CardDescription className="text-gray-300">
                O melhor para farmácias que querem crescer
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-6">
                <span className="text-4xl font-bold text-white">
                  {formatPrice(PLANS.premium.price)}
                </span>
                <span className="text-gray-300">/mês</span>
              </div>

              <ul className="space-y-3 mb-8">
                {PLANS.premium.features.map((feature, index) => (
                  <li key={index} className="flex items-start text-gray-200">
                    <Check className="h-5 w-5 text-green-400 mr-2 flex-shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button
                onClick={() => handleSubscribe('premium')}
                disabled={loading !== null}
                className="w-full bg-pharmacy-blue hover:bg-pharmacy-blue/90"
              >
                {loading === 'premium' ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processando...
                  </>
                ) : (
                  <>
                    <CreditCard className="mr-2 h-4 w-4" />
                    Assinar Premium
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 text-center">
          <p className="text-gray-400 text-sm">
            Pagamento seguro via Mercado Pago. Cancele quando quiser.
          </p>
          <p className="text-gray-500 text-xs mt-2">
            Dúvidas? Entre em contato pelo WhatsApp ou email.
          </p>
        </div>
      </div>
    </div>
  )
}
