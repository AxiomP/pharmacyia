'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, CheckCircle, XCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

type CallbackStatus = 'loading' | 'success' | 'pending' | 'error'

// Configurações de polling com backoff exponencial
const INITIAL_POLL_INTERVAL_MS = 3000 // 3 segundos inicial
const MAX_POLL_INTERVAL_MS = 15000 // 15 segundos máximo
const MAX_POLL_ATTEMPTS = 15 // Máximo de tentativas (~2 minutos total com backoff)
const BACKOFF_MULTIPLIER = 1.5 // Multiplicador do backoff

export default function CadastroCallbackPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<CallbackStatus>('loading')
  const [message, setMessage] = useState('')
  const [pollCount, setPollCount] = useState(0)
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const pollTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Função para verificar status da farmácia
  const checkPharmacyStatus = useCallback(async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/cadastro/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkPharmacyStatus: true }),
      })

      const result = await response.json()

      if (result.status === 'active' || result.status === 'trial') {
        setStatus('success')
        setMessage('Pagamento confirmado! Sua conta foi ativada.')
        return true // Pagamento confirmado
      }

      return false // Ainda pendente
    } catch (error) {
      console.error('Erro ao verificar status:', error)
      return false
    }
  }, [])

  // Iniciar polling com backoff exponencial
  const startPolling = useCallback(() => {
    // Limpar intervalos anteriores
    if (pollIntervalRef.current) {
      clearTimeout(pollIntervalRef.current)
    }
    if (pollTimeoutRef.current) {
      clearTimeout(pollTimeoutRef.current)
    }

    let currentAttempt = 0
    let currentInterval = INITIAL_POLL_INTERVAL_MS

    const poll = async () => {
      currentAttempt++
      setPollCount(currentAttempt)

      const confirmed = await checkPharmacyStatus()

      if (confirmed) {
        // Pagamento confirmado, parar polling
        if (pollIntervalRef.current) {
          clearTimeout(pollIntervalRef.current)
        }
        return
      }

      // Verificar se atingiu máximo de tentativas
      if (currentAttempt >= MAX_POLL_ATTEMPTS) {
        setMessage(
          'O pagamento pode demorar alguns minutos para ser processado. ' +
          'Você pode continuar para o dashboard e verificar novamente mais tarde.'
        )
        return
      }

      // Calcular próximo intervalo com backoff exponencial
      currentInterval = Math.min(
        currentInterval * BACKOFF_MULTIPLIER,
        MAX_POLL_INTERVAL_MS
      )

      // Agendar próxima verificação
      pollIntervalRef.current = setTimeout(poll, currentInterval)
    }

    // Iniciar primeira verificação
    pollIntervalRef.current = setTimeout(poll, INITIAL_POLL_INTERVAL_MS)
  }, [checkPharmacyStatus])

  // Cleanup ao desmontar componente
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
      if (pollTimeoutRef.current) {
        clearTimeout(pollTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const verifyPayment = async () => {
      try {
        // Parâmetros retornados pelo Mercado Pago
        const preapprovalId = searchParams.get('preapproval_id')
        const paymentStatus = searchParams.get('status')
        const externalReference = searchParams.get('external_reference')

        // Se não há parâmetros do MP, verificar pelo status da farmácia
        if (!preapprovalId && !paymentStatus) {
          // Buscar status da farmácia diretamente
          const response = await fetch('/api/cadastro/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ checkPharmacyStatus: true }),
          })

          const result = await response.json()

          if (result.status === 'active' || result.status === 'trial') {
            setStatus('success')
            setMessage('Sua conta foi ativada com sucesso!')
          } else if (result.status === 'pending_payment') {
            setStatus('pending')
            setMessage('Aguardando confirmação do pagamento...')
            // Iniciar polling para verificar status periodicamente
            startPolling()
          } else {
            setStatus('error')
            setMessage(result.error || 'Não foi possível verificar o status da conta.')
          }
          return
        }

        // Verificar status com os parâmetros do MP
        const response = await fetch('/api/cadastro/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            preapprovalId,
            paymentStatus,
            externalReference,
          }),
        })

        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.error || 'Erro ao verificar pagamento')
        }

        if (result.status === 'active' || result.status === 'trial') {
          setStatus('success')
          setMessage('Pagamento confirmado! Sua conta foi ativada.')
        } else if (result.status === 'pending') {
          setStatus('pending')
          setMessage('Seu pagamento está sendo processado. Verificando automaticamente...')
          // Iniciar polling para verificar status periodicamente
          startPolling()
        } else {
          setStatus('error')
          setMessage(result.message || 'Houve um problema com o pagamento.')
        }
      } catch (error) {
        console.error('Erro ao verificar pagamento:', error)
        setStatus('error')
        setMessage(error instanceof Error ? error.message : 'Erro ao verificar pagamento')
      }
    }

    verifyPayment()
  }, [searchParams, startPolling])

  const handleContinue = () => {
    router.push('/dashboard')
  }

  const handleRetry = () => {
    // Redirecionar para configurações de assinatura para tentar novamente
    router.push('/dashboard/configuracoes?tab=assinatura')
  }

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {status === 'loading' && (
              <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
            )}
            {status === 'success' && (
              <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            )}
            {status === 'pending' && (
              <div className="h-16 w-16 rounded-full bg-yellow-100 flex items-center justify-center">
                <AlertCircle className="h-8 w-8 text-yellow-600" />
              </div>
            )}
            {status === 'error' && (
              <div className="h-16 w-16 rounded-full bg-red-100 flex items-center justify-center">
                <XCircle className="h-8 w-8 text-red-600" />
              </div>
            )}
          </div>

          <CardTitle className="text-2xl">
            {status === 'loading' && 'Verificando pagamento...'}
            {status === 'success' && 'Cadastro concluído!'}
            {status === 'pending' && 'Pagamento pendente'}
            {status === 'error' && 'Ops! Algo deu errado'}
          </CardTitle>

          <CardDescription className="text-base mt-2">
            {message}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {status === 'loading' && (
            <p className="text-center text-sm text-gray-500">
              Por favor, aguarde enquanto verificamos seu pagamento...
            </p>
          )}

          {status === 'success' && (
            <>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm text-green-800">
                  Bem-vindo ao Pharmacy.IA! Sua farmácia está pronta para usar.
                </p>
              </div>
              <Button onClick={handleContinue} className="w-full" size="lg">
                Acessar Dashboard
              </Button>
            </>
          )}

          {status === 'pending' && (
            <>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800">
                  {message}
                </p>
                {pollCount > 0 && (
                  <p className="text-xs text-yellow-600 mt-2 flex items-center gap-2">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Verificando status... (tentativa {pollCount}/{MAX_POLL_ATTEMPTS})
                  </p>
                )}
              </div>
              <Button onClick={handleContinue} className="w-full" size="lg" variant="outline">
                Continuar para o Dashboard
              </Button>
              <p className="text-xs text-gray-500 text-center">
                Você poderá acessar o sistema, mas algumas funcionalidades podem estar limitadas até a confirmação do pagamento.
              </p>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800">
                  Não foi possível confirmar seu pagamento. Você pode tentar novamente
                  ou entrar em contato com nosso suporte.
                </p>
              </div>
              <div className="flex gap-3">
                <Button onClick={handleRetry} className="flex-1" size="lg">
                  Tentar Novamente
                </Button>
                <Button
                  onClick={handleContinue}
                  variant="outline"
                  className="flex-1"
                  size="lg"
                >
                  Ir para Dashboard
                </Button>
              </div>
              <p className="text-xs text-gray-500 text-center">
                Suporte: suporte@pharmacy.ia
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
