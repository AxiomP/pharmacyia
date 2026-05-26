import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ChatbotConfigUpdateData } from '@/lib/validations/chatbot'

export interface ChatbotConfig {
  id: string
  pharmacy_id: string
  welcome_message: string | null
  away_message: string | null
  transfer_message: string | null
  is_active: boolean
  delay_seconds: number
  max_unknown_before_escalate: number
  created_at: string
  updated_at: string
}

interface ChatbotConfigResponse {
  config: ChatbotConfig
}

// Hook para buscar configuração do chatbot
export function useChatbotConfig() {
  return useQuery<ChatbotConfigResponse>({
    queryKey: ['chatbot-config'],
    queryFn: async () => {
      const response = await fetch('/api/chatbot/config')
      if (!response.ok) {
        throw new Error('Erro ao buscar configuração do chatbot')
      }
      return response.json()
    },
  })
}

// Hook para atualizar configuração do chatbot
export function useUpdateChatbotConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ChatbotConfigUpdateData) => {
      const response = await fetch('/api/chatbot/config', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Erro ao atualizar configuração')
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbot-config'] })
    },
  })
}
