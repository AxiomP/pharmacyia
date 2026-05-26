'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Search, Send, MessageSquare, Phone, MoreVertical, Loader2, Check, CheckCheck, Clock, AlertCircle, Wifi, WifiOff, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useWhatsAppRealtime } from '@/hooks/use-whatsapp-realtime'
import { DeleteConfirmationDialog } from '@/components/ui/delete-confirmation-dialog'
import { useToast } from '@/hooks/use-toast'
import type { Database } from '@/types/database'
import { parseDBDate } from '@/lib/date-utils'

type DbMessage = Database['public']['Tables']['messages']['Row']
type DbConversation = Database['public']['Tables']['conversations']['Row']

type Conversation = {
  id: string
  phone_number: string
  customer_name: string | null
  last_message: string | null
  last_message_at: string | null
  unread_count: number
}

type Message = {
  id: string
  content: string
  sender: string
  direction: string
  sent_at: string
  status?: 'pending' | 'sent' | 'delivered' | 'read' | 'failed'
}

function MessageStatus({ status }: { status?: string }) {
  if (!status || status === 'pending') {
    return <Clock className="h-3 w-3 text-green-200" />
  }
  if (status === 'sent') {
    return <Check className="h-3 w-3 text-green-200" />
  }
  if (status === 'delivered') {
    return <CheckCheck className="h-3 w-3 text-green-200" />
  }
  if (status === 'read') {
    return <CheckCheck className="h-3 w-3 text-blue-300" />
  }
  if (status === 'failed') {
    return <AlertCircle className="h-3 w-3 text-red-400" />
  }
  return null
}

export default function WhatsAppPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const phoneFromUrl = searchParams.get('phone')
  const conversationIdFromUrl = searchParams.get('conversationId')
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [message, setMessage] = useState('')
  const [isLoadingConversations, setIsLoadingConversations] = useState(true)
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [phoneProcessed, setPhoneProcessed] = useState(false)
  const [pharmacyId, setPharmacyId] = useState<string | null>(null)
  const [profilePictures, setProfilePictures] = useState<Record<string, string | null>>({})
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const { toast } = useToast()

  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Fetch pharmacy_id on mount
  useEffect(() => {
    const fetchPharmacyId = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: userData } = await supabase
        .from('users')
        .select('pharmacy_id')
        .eq('id', user.id)
        .single() as { data: { pharmacy_id: string | null } | null }

      if (userData?.pharmacy_id) {
        setPharmacyId(userData.pharmacy_id)
      }
    }

    fetchPharmacyId()
  }, [])

  // Use conversation ID for stable dependency (not object reference)
  const selectedConversationId = selectedConversation?.id || null

  // Handle realtime conversation updates
  const handleConversationUpdate = useCallback((dbConv: DbConversation) => {
    setConversations(prev => {
      const existing = prev.find(c => c.id === dbConv.id)
      const mapped: Conversation = {
        id: dbConv.id,
        phone_number: dbConv.phone_number,
        customer_name: dbConv.customer_name,
        last_message: dbConv.last_message,
        last_message_at: dbConv.last_message_at,
        unread_count: dbConv.unread_count ?? 0,
      }

      if (existing) {
        // Update existing conversation
        return prev.map(c => c.id === dbConv.id ? mapped : c)
          .sort((a, b) => {
            const dateA = a.last_message_at ? new Date(a.last_message_at).getTime() : 0
            const dateB = b.last_message_at ? new Date(b.last_message_at).getTime() : 0
            return dateB - dateA
          })
      } else {
        // Add new conversation at the top
        return [mapped, ...prev]
      }
    })
  }, [])

  // Handle realtime message updates
  const handleNewMessage = useCallback((dbMsg: DbMessage) => {
    // Ignorar se não é da conversa selecionada
    if (dbMsg.conversation_id !== selectedConversationId) return

    setMessages(prev => {
      // Verificar duplicata por ID OU por whatsapp_message_id
      const existingIndex = prev.findIndex(m =>
        m.id === dbMsg.id ||
        (dbMsg.whatsapp_message_id && m.id === dbMsg.whatsapp_message_id)
      )

      const mapped: Message = {
        id: dbMsg.id,
        content: dbMsg.content,
        sender: dbMsg.sender,
        direction: dbMsg.direction,
        sent_at: dbMsg.sent_at || new Date().toISOString(),
        status: (dbMsg.status as Message['status']) || 'sent',
      }

      if (existingIndex >= 0) {
        // Atualizar existente (mantém posição)
        const newMessages = [...prev]
        newMessages[existingIndex] = mapped
        return newMessages
      } else {
        // Adicionar nova
        return [...prev, mapped]
      }
    })
  }, [selectedConversationId])

  // Supabase Realtime subscription
  const { isConnected: isRealtimeConnected } = useWhatsAppRealtime({
    pharmacyId,
    selectedConversationId,
    onConversationUpdate: handleConversationUpdate,
    onNewMessage: handleNewMessage,
  })

  // Function to find or create conversation by phone
  const findOrCreateConversationByPhone = useCallback(async (phone: string) => {
    const normalizedPhone = phone.replace(/\D/g, '')

    // First check if conversation already exists in current list
    const existing = conversations.find(c => c.phone_number === normalizedPhone)
    if (existing) {
      setSelectedConversation(existing)
      // Clear phone param from URL
      router.replace('/dashboard/whatsapp', { scroll: false })
      return
    }

    // If not found, we need to wait for conversations to load first
    if (isLoadingConversations) return

    // Check again after loading
    const existingAfterLoad = conversations.find(c => c.phone_number === normalizedPhone)
    if (existingAfterLoad) {
      setSelectedConversation(existingAfterLoad)
      router.replace('/dashboard/whatsapp', { scroll: false })
      return
    }

    // Create a temporary local conversation (will be created properly when first message is sent)
    // The conversation should already exist from customer creation, but just in case
    const tempConversation: Conversation = {
      id: `temp-${normalizedPhone}`,
      phone_number: normalizedPhone,
      customer_name: null,
      last_message: null,
      last_message_at: null,
      unread_count: 0,
    }

    setConversations(prev => [tempConversation, ...prev])
    setSelectedConversation(tempConversation)
    router.replace('/dashboard/whatsapp', { scroll: false })
  }, [conversations, isLoadingConversations, router])

  // Process phone from URL after conversations load
  useEffect(() => {
    if (phoneFromUrl && !phoneProcessed && !isLoadingConversations && conversations.length >= 0) {
      setPhoneProcessed(true)
      findOrCreateConversationByPhone(phoneFromUrl)
    }
  }, [phoneFromUrl, phoneProcessed, isLoadingConversations, conversations, findOrCreateConversationByPhone])

  // Process conversationId from URL (e.g. from notification click)
  useEffect(() => {
    if (conversationIdFromUrl && !isLoadingConversations && conversations.length > 0) {
      const conv = conversations.find(c => c.id === conversationIdFromUrl)
      if (conv) {
        setSelectedConversation(conv)
        router.replace('/dashboard/whatsapp', { scroll: false })
      }
    }
  }, [conversationIdFromUrl, isLoadingConversations, conversations, router])

  // Fetch conversations on mount
  useEffect(() => {
    fetchConversations()
  }, [])

  // Fetch messages when conversation is selected (initial load only, realtime handles updates)
  useEffect(() => {
    if (!selectedConversationId) return
    fetchMessages(selectedConversationId)
  }, [selectedConversationId])

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const fetchConversations = async () => {
    try {
      const response = await fetch('/api/whatsapp/conversations')
      const data = await response.json()

      if (response.ok) {
        setConversations(data.conversations || [])
      }
    } catch (error) {
      console.error('Error fetching conversations:', error)
    } finally {
      setIsLoadingConversations(false)
    }
  }

  const fetchMessages = async (conversationId: string) => {
    try {
      setIsLoadingMessages(true)
      const response = await fetch(`/api/whatsapp/messages?conversationId=${conversationId}`)
      const data = await response.json()

      console.log('[Frontend] Raw API response:', data)

      if (response.ok) {
        // Handle both formats: { messages: [...] } or bare array [...]
        const msgs = Array.isArray(data) ? data : (data.messages || [])
        console.log('[Frontend] Setting messages:', msgs.length)
        setMessages(msgs)
      }
    } catch (error) {
      console.error('Error fetching messages:', error)
    } finally {
      setIsLoadingMessages(false)
    }
  }

  const handleSendMessage = async () => {
    if (!message.trim() || !selectedConversation || isSending) return

    setIsSending(true)

    try {
      const response = await fetch('/api/whatsapp/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          conversationId: selectedConversation.id,
          phoneNumber: selectedConversation.phone_number,
          message: message.trim(),
        }),
      })

      const data = await response.json()

      if (response.ok) {
        // Add message to local state optimistically
        setMessages((prev) => [
          ...prev,
          {
            id: data.message?.id || Date.now().toString(),
            content: message.trim(),
            sender: 'pharmacy',
            direction: 'outgoing',
            sent_at: new Date().toISOString(),
            status: data.message?.status || 'sent',
          },
        ])
        setMessage('')

        // Update conversation list
        fetchConversations()
      } else {
        alert(data.error || 'Failed to send message')
      }
    } catch (error) {
      console.error('Error sending message:', error)
      alert('Failed to send message. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  const handleConversationClick = (conversation: Conversation) => {
    // Skip if already selected (avoids clearing and refetching same conversation)
    if (selectedConversation?.id === conversation.id) return
    // Clear messages when switching to a different conversation
    setMessages([])
    setSelectedConversation(conversation)
  }

  const handleDeleteConversation = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/whatsapp/conversations/${deleteTarget.id}`, { method: 'DELETE' })
      if (response.ok) {
        toast({ title: 'Conversa excluída com sucesso' })
        setConversations(prev => prev.filter(c => c.id !== deleteTarget.id))
        if (selectedConversation?.id === deleteTarget.id) {
          setSelectedConversation(null)
          setMessages([])
        }
      } else {
        const data = await response.json()
        toast({ title: 'Erro ao excluir', description: data.error || 'Tente novamente', variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Erro ao excluir', description: 'Erro de conexão', variant: 'destructive' })
    } finally {
      setIsDeleting(false)
      setDeleteTarget(null)
    }
  }

  const formatTime = (dateString: string | null) => {
    if (!dateString) return ''

    const date = parseDBDate(dateString)
    const now = new Date()

    // Comparar datas no fuso de São Paulo
    const dateStr = date.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    const nowStr = now.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    const isToday = dateStr === nowStr

    if (isToday) {
      return date.toLocaleTimeString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit'
      })
    } else {
      return date.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit'
      })
    }
  }

  const getInitials = (name: string | null) => {
    if (!name) return '?'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const filteredConversations = conversations.filter((conv) => {
    const searchLower = searchTerm.toLowerCase()
    return (
      conv.customer_name?.toLowerCase().includes(searchLower) ||
      conv.phone_number.includes(searchLower) ||
      conv.last_message?.toLowerCase().includes(searchLower)
    )
  })

  // Função para buscar foto de perfil (com cache)
  const fetchProfilePictureUrl = useCallback(async (phone: string) => {
    if (profilePictures[phone] !== undefined) return // Já buscou

    setProfilePictures(prev => ({ ...prev, [phone]: null })) // Mark as loading

    try {
      const res = await fetch(`/api/whatsapp/profile-picture?phone=${phone}`)
      const data = await res.json()
      setProfilePictures(prev => ({ ...prev, [phone]: data.url || null }))
    } catch {
      setProfilePictures(prev => ({ ...prev, [phone]: null }))
    }
  }, [profilePictures])

  // Buscar foto quando conversa é selecionada
  useEffect(() => {
    if (selectedConversation?.phone_number) {
      fetchProfilePictureUrl(selectedConversation.phone_number)
    }
  }, [selectedConversation?.phone_number, fetchProfilePictureUrl])

  // Buscar fotos das conversas visíveis na lista (primeiras 10)
  useEffect(() => {
    const visibleConversations = filteredConversations.slice(0, 10)
    visibleConversations.forEach(conv => {
      if (profilePictures[conv.phone_number] === undefined) {
        fetchProfilePictureUrl(conv.phone_number)
      }
    })
  }, [filteredConversations, profilePictures, fetchProfilePictureUrl])

  return (
    <div className="container mx-auto py-2 px-4">
      <div className="grid grid-cols-12 gap-4 h-[calc(100vh-140px)]">
        {/* Lista de conversas */}
        <Card className="col-span-12 md:col-span-4 flex flex-col overflow-hidden">
          <div className="p-4 border-b flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="search"
                placeholder="Buscar conversas..."
                className="pl-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex-shrink-0" title={isRealtimeConnected ? 'Tempo real ativo' : 'Conectando...'}>
              {isRealtimeConnected ? (
                <Wifi className="h-4 w-4 text-green-500" />
              ) : (
                <WifiOff className="h-4 w-4 text-yellow-500 animate-pulse" />
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {isLoadingConversations && filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 p-8">
                <Loader2 className="h-12 w-12 mb-4 text-gray-300 animate-spin" />
                <p className="text-center">Carregando conversas...</p>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 p-8">
                <MessageSquare className="h-12 w-12 mb-4 text-gray-300" />
                <p className="text-center">Nenhuma conversa ainda</p>
                <p className="text-sm text-center mt-2">
                  As conversas aparecerão aqui quando alguém enviar uma mensagem
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => handleConversationClick(conv)}
                  className={`group p-4 border-b cursor-pointer hover:bg-gray-50 transition-colors relative ${
                    selectedConversation?.id === conv.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteTarget(conv) }}
                    className="absolute top-2 right-2 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity text-red-400 hover:text-red-600 hover:bg-red-50"
                    title="Excluir conversa"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-12 h-12 relative">
                      {profilePictures[conv.phone_number] ? (
                        <img
                          src={profilePictures[conv.phone_number]!}
                          alt=""
                          className="w-12 h-12 rounded-full object-cover"
                          onError={(e) => {
                            // Fallback para iniciais se imagem falhar
                            setProfilePictures(prev => ({ ...prev, [conv.phone_number]: null }))
                          }}
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-green-600 text-white flex items-center justify-center font-semibold">
                          {getInitials(conv.customer_name)}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-semibold text-gray-900 truncate">
                          {conv.customer_name || conv.phone_number}
                        </p>
                        <span className="text-xs text-gray-500">
                          {formatTime(conv.last_message_at)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 truncate">
                        {conv.last_message || 'Sem mensagens'}
                      </p>
                    </div>
                    {conv.unread_count > 0 && (
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-600 text-white text-xs flex items-center justify-center">
                        {conv.unread_count}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Área de mensagens */}
        <Card className="col-span-12 md:col-span-8 flex flex-col overflow-hidden">
          {selectedConversation ? (
            <>
              {/* Header da conversa */}
              <div className="p-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 relative">
                    {profilePictures[selectedConversation.phone_number] ? (
                      <img
                        src={profilePictures[selectedConversation.phone_number]!}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover"
                        onError={() => {
                          setProfilePictures(prev => ({ ...prev, [selectedConversation.phone_number]: null }))
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-green-600 text-white flex items-center justify-center font-semibold">
                        {getInitials(selectedConversation.customer_name)}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold">
                      {selectedConversation.customer_name || 'Cliente'}
                    </p>
                    <p className="text-sm text-gray-600">
                      +{selectedConversation.phone_number}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon">
                    <Phone className="h-5 w-5" />
                  </Button>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-5 w-5" />
                  </Button>
                </div>
              </div>

              {/* Mensagens */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                {isLoadingMessages && messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="h-8 w-8 text-gray-400 animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <p>Nenhuma mensagem ainda</p>
                  </div>
                ) : (
                  // Filtrar duplicatas antes do render para evitar erros de chave React
                  messages.filter((msg, index, self) =>
                    index === self.findIndex(m => m.id === msg.id)
                  ).map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.direction === 'outgoing' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[70%] rounded-lg p-3 ${
                          msg.direction === 'outgoing'
                            ? 'bg-green-600 text-white'
                            : 'bg-white text-gray-900 border'
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                        <div
                          className={`flex items-center justify-end gap-1 mt-1 ${
                            msg.direction === 'outgoing' ? 'text-green-100' : 'text-gray-500'
                          }`}
                        >
                          <span className="text-xs">{formatTime(msg.sent_at)}</span>
                          {msg.direction === 'outgoing' && <MessageStatus status={msg.status} />}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input de mensagem */}
              <div className="p-4 border-t">
                <div className="flex gap-2">
                  <Input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                    placeholder="Digite uma mensagem..."
                    className="flex-1"
                    disabled={isSending}
                  />
                  <Button
                    onClick={handleSendMessage}
                    className="bg-green-600 hover:bg-green-700"
                    disabled={isSending || !message.trim()}
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <MessageSquare className="h-16 w-16 mb-4 text-gray-300" />
              <p className="text-lg font-medium">Selecione uma conversa</p>
              <p className="text-sm mt-2">Escolha uma conversa na lista para começar</p>
            </div>
          )}
        </Card>
      </div>

      <DeleteConfirmationDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Excluir conversa"
        description={`Tem certeza que deseja excluir a conversa com "${deleteTarget?.customer_name || deleteTarget?.phone_number}"? Todas as mensagens serão perdidas.`}
        onConfirm={handleDeleteConversation}
        isDeleting={isDeleting}
      />
    </div>
  )
}
