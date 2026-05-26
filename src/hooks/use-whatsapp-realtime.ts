'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

type Conversation = Database['public']['Tables']['conversations']['Row']
type Message = Database['public']['Tables']['messages']['Row']

interface UseWhatsAppRealtimeOptions {
  pharmacyId: string | null
  selectedConversationId: string | null
  onNewMessage?: (message: Message) => void
  onConversationUpdate?: (conversation: Conversation) => void
}

interface UseWhatsAppRealtimeReturn {
  isConnected: boolean
  error: string | null
}

/**
 * Hook para escutar atualizações em tempo real de conversas e mensagens do WhatsApp
 * usando Supabase Realtime.
 *
 * IMPORTANTE: Requer que as tabelas 'conversations' e 'messages' tenham
 * Realtime habilitado no Supabase Dashboard:
 *
 * ALTER PUBLICATION supabase_realtime ADD TABLE conversations;
 * ALTER PUBLICATION supabase_realtime ADD TABLE messages;
 */
export function useWhatsAppRealtime({
  pharmacyId,
  selectedConversationId,
  onNewMessage,
  onConversationUpdate,
}: UseWhatsAppRealtimeOptions): UseWhatsAppRealtimeReturn {
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const supabaseRef = useRef(createClient())
  const conversationsChannelRef = useRef<RealtimeChannel | null>(null)
  const messagesChannelRef = useRef<RealtimeChannel | null>(null)

  // Cleanup function for channels
  const cleanupChannels = useCallback(() => {
    if (conversationsChannelRef.current) {
      supabaseRef.current.removeChannel(conversationsChannelRef.current)
      conversationsChannelRef.current = null
    }
    if (messagesChannelRef.current) {
      supabaseRef.current.removeChannel(messagesChannelRef.current)
      messagesChannelRef.current = null
    }
  }, [])

  // Subscribe to conversations channel
  useEffect(() => {
    if (!pharmacyId) {
      setIsConnected(false)
      return
    }

    const supabase = supabaseRef.current

    // Cleanup previous channel
    if (conversationsChannelRef.current) {
      supabase.removeChannel(conversationsChannelRef.current)
    }

    const channel = supabase
      .channel(`conversations:pharmacy_id=${pharmacyId}`)
      .on<Conversation>(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'conversations',
          filter: `pharmacy_id=eq.${pharmacyId}`,
        },
        (payload: RealtimePostgresChangesPayload<Conversation>) => {
          console.log('[Realtime] Conversation change:', payload.eventType)

          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const conversation = payload.new as Conversation
            onConversationUpdate?.(conversation)
          }
        }
      )
      .subscribe((status) => {
        console.log('[Realtime] Conversations channel status:', status)
        if (status === 'SUBSCRIBED') {
          setIsConnected(true)
          setError(null)
        } else if (status === 'CHANNEL_ERROR') {
          setError('Erro ao conectar ao canal de conversas')
          setIsConnected(false)
        } else if (status === 'TIMED_OUT') {
          setError('Timeout ao conectar ao Realtime')
          setIsConnected(false)
        }
      })

    conversationsChannelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [pharmacyId, onConversationUpdate])

  // Subscribe to messages channel (when a conversation is selected)
  useEffect(() => {
    if (!selectedConversationId || !pharmacyId) {
      // Cleanup messages channel when no conversation is selected
      if (messagesChannelRef.current) {
        supabaseRef.current.removeChannel(messagesChannelRef.current)
        messagesChannelRef.current = null
      }
      return
    }

    const supabase = supabaseRef.current

    // Cleanup previous messages channel
    if (messagesChannelRef.current) {
      supabase.removeChannel(messagesChannelRef.current)
    }

    const channel = supabase
      .channel(`messages:conversation_id=${selectedConversationId}`)
      .on<Message>(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${selectedConversationId}`,
        },
        (payload: RealtimePostgresChangesPayload<Message>) => {
          console.log('[Realtime] Message change:', payload.eventType)

          if (payload.eventType === 'INSERT') {
            const message = payload.new as Message
            onNewMessage?.(message)
          } else if (payload.eventType === 'UPDATE') {
            // Status updates (sent, delivered, read)
            const message = payload.new as Message
            onNewMessage?.(message)
          }
        }
      )
      .subscribe((status) => {
        console.log('[Realtime] Messages channel status:', status)
      })

    messagesChannelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [selectedConversationId, pharmacyId, onNewMessage])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupChannels()
    }
  }, [cleanupChannels])

  return {
    isConnected,
    error,
  }
}
