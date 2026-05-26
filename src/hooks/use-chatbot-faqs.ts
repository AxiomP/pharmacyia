import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ChatbotFaqCreateData, ChatbotFaqUpdateData } from '@/lib/validations/chatbot'

export interface ChatbotFaq {
  id: string
  pharmacy_id: string
  question: string
  answer: string
  keywords: string[] | null
  category: string | null
  is_active: boolean
  display_order: number
  created_at: string
  updated_at: string
}

interface ChatbotFaqsResponse {
  faqs: ChatbotFaq[]
}

interface ChatbotFaqResponse {
  faq: ChatbotFaq
}

// Hook para buscar lista de FAQs
export function useChatbotFaqs() {
  return useQuery<ChatbotFaqsResponse>({
    queryKey: ['chatbot-faqs'],
    queryFn: async () => {
      const response = await fetch('/api/chatbot/faqs')
      if (!response.ok) {
        throw new Error('Erro ao buscar FAQs')
      }
      return response.json()
    },
  })
}

// Hook para criar FAQ
export function useCreateChatbotFaq() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ChatbotFaqCreateData) => {
      const response = await fetch('/api/chatbot/faqs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Erro ao criar FAQ')
      }

      return response.json() as Promise<ChatbotFaqResponse>
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbot-faqs'] })
    },
  })
}

// Hook para atualizar FAQ
export function useUpdateChatbotFaq() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ChatbotFaqUpdateData }) => {
      const response = await fetch(`/api/chatbot/faqs/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Erro ao atualizar FAQ')
      }

      return response.json() as Promise<ChatbotFaqResponse>
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbot-faqs'] })
    },
  })
}

// Hook para deletar FAQ
export function useDeleteChatbotFaq() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/chatbot/faqs/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Erro ao deletar FAQ')
      }

      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatbot-faqs'] })
    },
  })
}
