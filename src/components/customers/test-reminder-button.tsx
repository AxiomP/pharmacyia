'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Loader2, Send } from 'lucide-react'

interface TestReminderButtonProps {
  customerId: string
  customerName: string
  hasWhatsapp: boolean
}

export function TestReminderButton({
  customerId,
  customerName,
  hasWhatsapp,
}: TestReminderButtonProps) {
  const [isSending, setIsSending] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const handleSend = async () => {
    if (!confirm(`Enviar lembrete de teste para ${customerName}?`)) return

    setIsSending(true)
    setFeedback(null)

    try {
      const response = await fetch('/api/reminders/test-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Falha ao enviar lembrete')
      }

      setFeedback({
        type: 'success',
        message: `Lembrete enviado para ${data.customer} (${data.product}).`,
      })
    } catch (error) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error ? error.message : 'Erro ao enviar lembrete',
      })
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-lg border-b pb-2">Ações</h3>

      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          onClick={handleSend}
          disabled={isSending || !hasWhatsapp}
          className="w-full sm:w-auto"
        >
          {isSending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" />
              Enviar lembrete de recompra (teste)
            </>
          )}
        </Button>

        {!hasWhatsapp && (
          <p className="text-sm text-muted-foreground">
            Cliente precisa ter WhatsApp cadastrado para receber o lembrete.
          </p>
        )}

        {feedback && (
          <p
            className={`text-sm ${
              feedback.type === 'success' ? 'text-green-600' : 'text-destructive'
            }`}
          >
            {feedback.message}
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          Dispara um lembrete imediato usando o último produto comprado pelo
          cliente. Útil para validar o fluxo de carrossel da Fabi.
        </p>
      </div>
    </div>
  )
}
