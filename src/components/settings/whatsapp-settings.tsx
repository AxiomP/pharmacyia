'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MessageSquare, Smartphone, Zap, Loader2, RefreshCw } from 'lucide-react'

// Constantes otimizadas para polling
const POLL_INTERVAL = 5000      // 5s entre polls (era 2s)
const MAX_POLLS = 12            // 2 minutos total (12 * 5s = 60s + margem)
const QR_TTL = 20000            // QR expira em 20s
const MAX_CLOSE_COUNT = 3       // Parar após 3 "close" consecutivos

export function WhatsAppSettings() {
  const [isConnected, setIsConnected] = useState(false)
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null)
  const [showQRCode, setShowQRCode] = useState(false)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [initStatus, setInitStatus] = useState<string | null>(null)

  // Novos estados para countdown e detecção de close
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null)
  const [countdown, setCountdown] = useState<number>(20)
  const [closeCount, setCloseCount] = useState(0)
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const pollCountRef = useRef(0)

  // Check connection status on component mount
  useEffect(() => {
    checkConnectionStatus()
  }, [])

  // Countdown effect para expiração do QR
  useEffect(() => {
    if (!qrExpiresAt || !showQRCode) return

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((qrExpiresAt - Date.now()) / 1000))
      setCountdown(remaining)

      if (remaining === 0) {
        setNeedsRefresh(true)
        setInitStatus('QR Code expirou. Clique para gerar novo.')
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [qrExpiresAt, showQRCode])

  // Poll for QR code when showing QR code modal
  useEffect(() => {
    if (!showQRCode) return

    pollCountRef.current = 0
    let consecutiveCloseCount = 0
    let consecutiveErrors = 0
    const MAX_CONSECUTIVE_ERRORS = 3

    const pollQRCode = async () => {
      try {
        pollCountRef.current++

        // Check max polls
        if (pollCountRef.current > MAX_POLLS) {
          setError('Timeout: QR code não foi gerado. Verifique se a Evolution API está rodando.')
          setShowQRCode(false)
          setIsConnecting(false)
          return
        }

        const response = await fetch('/api/whatsapp/qr-code')
        const data = await response.json()

        // Handle connection error (Evolution API down/timeout)
        const isConnectionError = data.status === 'error' ||
          data.error?.includes('Timeout') ||
          data.error?.includes('fetch failed') ||
          data.error?.includes('ECONNREFUSED')

        if (isConnectionError) {
          consecutiveErrors++
          console.log(`[WhatsApp] Erro de conexão ${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}`)

          if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
            setError(`Evolution API não está respondendo. Verifique se o Docker está rodando.\n\nErro: ${data.error || 'Conexão recusada'}`)
            setShowQRCode(false)
            setIsConnecting(false)
            setInitStatus(null)
            return
          }

          setInitStatus(`Tentando reconectar... (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS})`)
          return
        }

        // Reset error counter on successful response
        consecutiveErrors = 0

        // Handle connected state
        if (data.connected || data.status === 'connected') {
          setIsConnected(true)
          setPhoneNumber(data.phoneNumber)
          setShowQRCode(false)
          setQrCode(null)
          setIsConnecting(false)
          setError(null)
          setInitStatus(null)
          setQrExpiresAt(null)
          setCloseCount(0)
          return
        }

        // Handle QR expired (needs refresh)
        if (data.status === 'qr_expired' || data.needsRefresh) {
          setNeedsRefresh(true)
          setQrCode(null)
          setInitStatus('QR Code expirou. Clique para gerar novo.')
          return
        }

        // Detectar estado 'close' consecutivo (problema de conexão)
        if (data.status === 'close') {
          consecutiveCloseCount++
          setCloseCount(consecutiveCloseCount)
          console.log(`[WhatsApp] Estado 'close' detectado ${consecutiveCloseCount}/${MAX_CLOSE_COUNT}`)

          if (consecutiveCloseCount >= MAX_CLOSE_COUNT) {
            setError('Conexão instável. Possíveis causas:\n• QR Code foi escaneado mas expirou\n• Outra sessão web está ativa\n• WhatsApp do celular precisa ser atualizado\n\nTente desconectar outras sessões e gerar novo QR.')
            setShowQRCode(false)
            setIsConnecting(false)
            setInitStatus(null)
            return
          }
        } else {
          consecutiveCloseCount = 0
        }

        // Handle QR code ready
        if (data.qrCode) {
          setQrCode(data.qrCode)
          setError(null)
          setNeedsRefresh(false)

          // Iniciar countdown apenas quando QR é novo
          if (!qrExpiresAt || countdown <= 0) {
            setQrExpiresAt(Date.now() + QR_TTL)
            setCountdown(20)
          }

          setInitStatus(null)
        } else if (data.status === 'initializing') {
          // Show current initialization status
          setInitStatus(data.message || 'Gerando QR Code...')
        }
      } catch (error) {
        console.error('Error polling QR code:', error)
        consecutiveErrors++

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          setError('Erro de conexão. Verifique sua rede e se o servidor está rodando.')
          setShowQRCode(false)
          setIsConnecting(false)
          return
        }

        setInitStatus(`Erro de conexão. Tentando novamente... (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS})`)
      }
    }

    // Initial poll
    pollQRCode()

    // Poll every 5 seconds (otimizado para reduzir spam)
    const intervalId = setInterval(pollQRCode, POLL_INTERVAL)

    return () => {
      clearInterval(intervalId)
    }
  }, [showQRCode])

  const checkConnectionStatus = async () => {
    try {
      const response = await fetch('/api/whatsapp/status')
      const data = await response.json()

      if (data.connected) {
        setIsConnected(true)
        setPhoneNumber(data.phone)
      } else {
        setIsConnected(false)
        setPhoneNumber(null)
      }
    } catch (error) {
      console.error('Error checking connection status:', error)
    }
  }

  const handleConnect = async () => {
    setIsLoading(true)
    setIsConnecting(true)
    setError(null)
    setNeedsRefresh(false)
    setCloseCount(0)

    try {
      const response = await fetch('/api/whatsapp/connect', {
        method: 'POST',
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to connect')
      }

      // Se já veio QR Code na resposta, usar diretamente
      if (data.qrCode) {
        setQrCode(data.qrCode)
        setQrExpiresAt(data.qrGeneratedAt ? data.qrGeneratedAt + (data.qrExpiresIn || QR_TTL) : Date.now() + QR_TTL)
        setCountdown(Math.ceil((data.qrExpiresIn || QR_TTL) / 1000))
      } else {
        // Resetar countdown para quando QR chegar via polling
        setQrExpiresAt(null)
        setCountdown(20)
      }

      setShowQRCode(true)
    } catch (error) {
      console.error('Error connecting to WhatsApp:', error)
      setError(error instanceof Error ? error.message : 'Failed to connect')
      setIsConnecting(false)
    } finally {
      setIsLoading(false)
    }
  }

  // Gerar novo QR quando o anterior expira
  const handleRefreshQR = async () => {
    setNeedsRefresh(false)
    setQrCode(null)
    setInitStatus('Gerando novo QR Code...')
    await handleConnect()
  }

  const handleDisconnect = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/whatsapp/disconnect', {
        method: 'POST',
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to disconnect')
      }

      setIsConnected(false)
      setPhoneNumber(null)
    } catch (error) {
      console.error('Error disconnecting from WhatsApp:', error)
      setError(error instanceof Error ? error.message : 'Failed to disconnect')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancelConnection = () => {
    setShowQRCode(false)
    setQrCode(null)
    setIsConnecting(false)
    setInitStatus(null)
    setQrExpiresAt(null)
    setCountdown(20)
    setNeedsRefresh(false)
    setCloseCount(0)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Conexão WhatsApp
          </CardTitle>
          <CardDescription>
            Conecte sua conta do WhatsApp para enviar mensagens automáticas e gerenciar conversas
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
              <p className="font-semibold mb-2">Erro ao conectar WhatsApp:</p>
              <p className="mb-3">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setError(null)
                  handleConnect()
                }}
                disabled={isLoading}
              >
                Tentar Novamente
              </Button>
            </div>
          )}

          {!isConnected ? (
            <div className="text-center py-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
                <Smartphone className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold mb-2">WhatsApp não conectado</h3>
              <p className="text-gray-600 mb-6">
                Conecte sua conta do WhatsApp para começar a usar o chatbot e enviar mensagens
                automáticas
              </p>

              {showQRCode ? (
                <div className="max-w-sm mx-auto">
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 mb-4">
                    {needsRefresh ? (
                      <div className="flex flex-col items-center">
                        <RefreshCw className="h-16 w-16 mx-auto text-orange-500 mb-4" />
                        <p className="text-sm text-orange-600 font-medium mb-4">
                          QR Code expirou
                        </p>
                        <Button
                          onClick={handleRefreshQR}
                          variant="outline"
                          className="border-orange-500 text-orange-600 hover:bg-orange-50"
                        >
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Gerar novo QR Code
                        </Button>
                      </div>
                    ) : qrCode ? (
                      <div className="flex flex-col items-center">
                        <img
                          src={qrCode.startsWith('data:') ? qrCode : `data:image/png;base64,${qrCode}`}
                          alt="WhatsApp QR Code"
                          className="w-64 h-64"
                        />
                        {/* Countdown de expiração */}
                        <div className="mt-4 flex items-center gap-2">
                          <div className={`text-sm font-medium ${countdown <= 5 ? 'text-red-500' : countdown <= 10 ? 'text-orange-500' : 'text-gray-500'}`}>
                            Expira em {countdown}s
                          </div>
                          {countdown <= 5 && (
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                          )}
                        </div>
                        <p className="text-sm text-gray-500 mt-2">
                          Escaneie este QR Code com seu WhatsApp
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <Loader2 className="h-32 w-32 mx-auto text-gray-400 animate-spin" />
                        <p className="text-sm text-gray-500 mt-4 font-medium">
                          Gerando QR Code...
                        </p>
                        {initStatus && (
                          <p className="text-xs text-gray-400 mt-2">
                            {initStatus}
                          </p>
                        )}
                        <p className="text-xs text-gray-400 mt-2">
                          Isso pode levar até 60 segundos...
                        </p>
                        {closeCount > 0 && (
                          <p className="text-xs text-orange-500 mt-2">
                            Tentativas de reconexão: {closeCount}/{MAX_CLOSE_COUNT}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                    <p className="text-sm text-blue-900 font-semibold mb-2">
                      Como conectar:
                    </p>
                    <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                      <li>Abra o WhatsApp no seu celular</li>
                      <li>Toque em Mais opções ou Configurações</li>
                      <li>Toque em Aparelhos conectados</li>
                      <li>Toque em Conectar um aparelho</li>
                      <li>Aponte seu celular para esta tela para capturar o QR code</li>
                    </ol>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleCancelConnection}
                    className="mt-4"
                    disabled={isLoading}
                  >
                    Cancelar
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={handleConnect}
                  className="bg-green-600 hover:bg-green-700"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Conectando...
                    </>
                  ) : (
                    <>
                      <Zap className="mr-2 h-4 w-4" />
                      Conectar WhatsApp
                    </>
                  )}
                </Button>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
                <MessageSquare className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-green-700">
                WhatsApp Conectado
              </h3>
              {phoneNumber && (
                <p className="text-gray-600 mb-2">
                  Número: +{phoneNumber}
                </p>
              )}
              <p className="text-sm text-gray-500 mb-6">
                Status: Ativo
              </p>
              <Button
                variant="destructive"
                onClick={handleDisconnect}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Desconectando...
                  </>
                ) : (
                  'Desconectar WhatsApp'
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Horário de Atendimento</CardTitle>
          <CardDescription>
            Configure os horários em que o chatbot estará ativo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Segunda a Sexta</p>
                <p className="text-sm text-gray-600">Horário comercial</p>
              </div>
              <div className="flex gap-2">
                <input
                  type="time"
                  defaultValue="08:00"
                  className="border border-input rounded-md px-3 py-2 text-sm"
                />
                <span className="flex items-center">até</span>
                <input
                  type="time"
                  defaultValue="18:00"
                  className="border border-input rounded-md px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Sábado</p>
                <p className="text-sm text-gray-600">Meio período</p>
              </div>
              <div className="flex gap-2">
                <input
                  type="time"
                  defaultValue="08:00"
                  className="border border-input rounded-md px-3 py-2 text-sm"
                />
                <span className="flex items-center">até</span>
                <input
                  type="time"
                  defaultValue="12:00"
                  className="border border-input rounded-md px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Domingo</p>
                <p className="text-sm text-gray-600">Fechado</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            <Button className="w-full mt-4">Salvar Horários</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
