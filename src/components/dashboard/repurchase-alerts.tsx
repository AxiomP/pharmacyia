'use client'

import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AlertCircle, Clock, Phone, TrendingUp } from 'lucide-react'

interface RepurchasePrediction {
  customerId: string
  customerName: string
  customerPhone?: string
  productName: string
  daysSinceLastPurchase: number
  urgency: 'low' | 'medium' | 'high'
}

interface RepurchaseSuggestionsResponse {
  predictions: RepurchasePrediction[]
  stats: {
    total: number
    high: number
    medium: number
    low: number
  }
}

async function fetchRepurchaseSuggestions(): Promise<RepurchaseSuggestionsResponse> {
  const response = await fetch('/api/ai/repurchase-suggestions?limit=10')

  if (!response.ok) {
    throw new Error('Erro ao buscar sugestões de recompra')
  }

  return response.json()
}

function getUrgencyColor(urgency: string): string {
  switch (urgency) {
    case 'high':
      return 'destructive'
    case 'medium':
      return 'default'
    case 'low':
      return 'secondary'
    default:
      return 'default'
  }
}

function getUrgencyLabel(urgency: string): string {
  switch (urgency) {
    case 'high':
      return 'Urgente'
    case 'medium':
      return 'Moderado'
    case 'low':
      return 'Baixo'
    default:
      return urgency
  }
}

export function RepurchaseAlerts() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['repurchase-suggestions'],
    queryFn: fetchRepurchaseSuggestions,
    refetchInterval: 5 * 60 * 1000, // Atualiza a cada 5 minutos
  })

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Sugestões de Recompra
          </CardTitle>
          <CardDescription>Carregando sugestões...</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-destructive" />
            Erro ao carregar sugestões
          </CardTitle>
          <CardDescription>
            Não foi possível carregar as sugestões de recompra.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const { predictions, stats } = data || { predictions: [], stats: { total: 0, high: 0, medium: 0, low: 0 } }

  if (predictions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Sugestões de Recompra
          </CardTitle>
          <CardDescription>
            Nenhum cliente precisa ser contatado no momento. Continue registrando vendas
            para gerar sugestões inteligentes!
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Sugestões de Recompra com IA
        </CardTitle>
        <CardDescription>
          {stats.total} {stats.total === 1 ? 'cliente' : 'clientes'} identificados
          para contato
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Estatísticas resumidas */}
        <div className="flex gap-2 flex-wrap">
          {stats.high > 0 && (
            <Badge variant="destructive">
              {stats.high} Urgente{stats.high > 1 ? 's' : ''}
            </Badge>
          )}
          {stats.medium > 0 && (
            <Badge variant="default">
              {stats.medium} Moderado{stats.medium > 1 ? 's' : ''}
            </Badge>
          )}
          {stats.low > 0 && (
            <Badge variant="secondary">
              {stats.low} Baixa prioridade
            </Badge>
          )}
        </div>

        {/* Lista de sugestões */}
        <div className="space-y-3">
          {predictions.map((prediction) => (
            <div
              key={`${prediction.customerId}-${prediction.productName}`}
              className="flex items-start justify-between p-3 bg-muted/50 rounded-lg border"
            >
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{prediction.customerName}</p>
                  <Badge variant={getUrgencyColor(prediction.urgency) as any} className="text-xs">
                    {getUrgencyLabel(prediction.urgency)}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {prediction.productName}
                </p>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {prediction.daysSinceLastPurchase} dias desde a última compra
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {prediction.customerPhone && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    onClick={() => {
                      // Abre WhatsApp com mensagem pré-formatada
                      const message = encodeURIComponent(
                        `Olá ${prediction.customerName}! Notamos que está na hora de repor ${prediction.productName}. Podemos separar para você?`
                      )
                      if (prediction.customerPhone) {
                        window.open(
                          `https://wa.me/${prediction.customerPhone.replace(/\D/g, '')}?text=${message}`,
                          '_blank'
                        )
                      }
                    }}
                  >
                    <Phone className="h-4 w-4" />
                    Contatar
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {predictions.length < stats.total && (
          <p className="text-sm text-center text-muted-foreground">
            Mostrando {predictions.length} de {stats.total} sugestões
          </p>
        )}
      </CardContent>
    </Card>
  )
}
