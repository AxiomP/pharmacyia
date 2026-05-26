import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export interface Notification {
  id: string
  pharmacy_id: string
  user_id: string | null
  type: 'repurchase_alert' | 'whatsapp_message' | 'sale' | 'import' | 'system'
  title: string
  message: string
  link: string | null
  read: boolean
  created_at: string
  updated_at: string
}

interface NotificationsResponse {
  notifications: Notification[]
  unreadCount: number
}

// Hook para buscar notificações
export function useNotifications(unreadOnly = false) {
  return useQuery<NotificationsResponse>({
    queryKey: ['notifications', unreadOnly],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (unreadOnly) {
        params.append('unread', 'true')
      }

      const response = await fetch(`/api/notifications?${params.toString()}`)
      if (!response.ok) {
        throw new Error('Erro ao buscar notificações')
      }
      return response.json()
    },
    refetchInterval: 30000, // Atualizar a cada 30 segundos
  })
}

// Hook para marcar notificação como lida
export function useMarkAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: 'PATCH',
      })

      if (!response.ok) {
        throw new Error('Erro ao marcar notificação como lida')
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidar queries para atualizar a lista
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

// Hook para deletar notificação
export function useDeleteNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const response = await fetch(`/api/notifications/${notificationId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Erro ao deletar notificação')
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidar queries para atualizar a lista
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

// Hook para criar notificação (uso interno do sistema)
export function useCreateNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (notification: {
      type: Notification['type']
      title: string
      message: string
      link?: string
      user_id?: string
    }) => {
      const response = await fetch('/api/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(notification),
      })

      if (!response.ok) {
        throw new Error('Erro ao criar notificação')
      }

      return response.json()
    },
    onSuccess: () => {
      // Invalidar queries para atualizar a lista
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
