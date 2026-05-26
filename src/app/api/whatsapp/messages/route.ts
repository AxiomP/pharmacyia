import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sendTextMessageWithRetry, getInstanceNameForPharmacy } from '@/lib/evolution'
import {
  getMessagesByConversationDB,
  markMessagesAsReadDB,
  addMessageDB,
  getConversationByPhoneDB,
  upsertConversationDB,
  updateMessageStatusByWhatsappIdDB,
} from '@/lib/whatsapp/db'
import { normalizePhoneFromJid } from '@/lib/whatsapp/phone-utils'
import { z } from 'zod'
import type { Database } from '@/lib/database.types'

type ConversationUpdate = Database['public']['Tables']['conversations']['Update']

// Force Node.js runtime
export const runtime = 'nodejs'

const sendMessageSchema = z.object({
  conversationId: z.string(),
  phoneNumber: z.string().min(10),
  message: z.string().min(1),
})

/**
 * GET /api/whatsapp/messages?conversationId=xxx
 * Returns all messages for a specific conversation
 */
export async function GET(request: NextRequest) {
  try {
    // 1. Get authenticated user
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Get user's pharmacy_id
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User data not found' },
        { status: 404 }
      )
    }

    const pharmacyId = (userData as { pharmacy_id: string }).pharmacy_id

    // 3. Get conversation ID from query params
    const { searchParams } = new URL(request.url)
    const conversationId = searchParams.get('conversationId')

    if (!conversationId) {
      return NextResponse.json(
        { error: 'conversationId is required' },
        { status: 400 }
      )
    }

    // 4. Verify conversation belongs to pharmacy (from database)
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (convError || !conversation) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      )
    }

    // 5. Get messages from database
    const messages = await getMessagesByConversationDB(conversationId)
    console.log('[Messages API] conversationId:', conversationId, 'messages count:', messages.length)

    // 6. Mark messages as read
    await markMessagesAsReadDB(conversationId)

    // 7. Return messages (already in correct format from database)
    return NextResponse.json({ messages })
  } catch (error) {
    console.error('Error in messages GET API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/whatsapp/messages
 * Sends a message to a customer via WhatsApp using Evolution API
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Get authenticated user
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Get user's pharmacy_id
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User data not found' },
        { status: 404 }
      )
    }

    const pharmacyId = (userData as { pharmacy_id: string }).pharmacy_id

    // 3. Validate request body
    const body = await request.json()
    const validatedData = sendMessageSchema.parse(body)

    // 4. Get instance name for this pharmacy
    const instanceName = await getInstanceNameForPharmacy(pharmacyId)
    if (!instanceName) {
      return NextResponse.json(
        { error: 'WhatsApp not configured for this pharmacy' },
        { status: 400 }
      )
    }

    // 5. Send message via Evolution API (com retry automático para erros de conexão)
    const result = await sendTextMessageWithRetry(
      validatedData.phoneNumber,
      validatedData.message,
      instanceName
    )

    if (!result.success) {
      console.error('Error sending WhatsApp message:', {
        error: result.error,
        phoneNumber: validatedData.phoneNumber,
        instanceName,
      })

      // Verificar se é erro de conexão fechada
      const isConnectionError =
        result.error?.toLowerCase().includes('connection closed') ||
        result.error?.toLowerCase().includes('not connected') ||
        result.error?.toLowerCase().includes('connection lost') ||
        result.error?.includes('múltiplas tentativas')

      return NextResponse.json(
        {
          error: isConnectionError
            ? 'WhatsApp desconectado. Reconecte na página de configurações.'
            : result.error || 'Falha ao enviar mensagem WhatsApp.',
          debug: { phoneNumber: validatedData.phoneNumber }
        },
        { status: isConnectionError ? 503 : 500 }
      )
    }

    // 6. Get or create conversation (normalize phone to prevent duplicates)
    const normalizedPhone = normalizePhoneFromJid(validatedData.phoneNumber)
    let conversation = await getConversationByPhoneDB(pharmacyId, normalizedPhone)
    if (!conversation) {
      conversation = await upsertConversationDB({
        pharmacy_id: pharmacyId,
        phone_number: normalizedPhone,
        customer_name: null,
        last_message: validatedData.message,
        last_message_at: new Date().toISOString(),
        unread_count: 0,
      })
    }

    // 7. Save message to database
    const whatsappMessageId = result.data?.key?.id || null
    const savedMessage = await addMessageDB({
      pharmacy_id: pharmacyId,
      conversation_id: conversation.id,
      sender: 'pharmacy',
      content: validatedData.message,
      message_type: 'text',
      direction: 'outgoing',
      whatsapp_message_id: whatsappMessageId,
      sent_at: new Date().toISOString(),
    })

    // 8. Update status to 'sent' since Evolution API returned success
    if (whatsappMessageId) {
      await updateMessageStatusByWhatsappIdDB(whatsappMessageId, 'sent')
    }

    // 9. Marcar interação humana (silencia IA por 30 minutos)
    const conversationUpdateData: ConversationUpdate = {
      last_human_interaction_at: new Date().toISOString(),
    }
    await supabase
      .from('conversations')
      .update(conversationUpdateData as never)
      .eq('id', conversation.id)

    return NextResponse.json({
      success: true,
      message: { ...savedMessage, status: 'sent' },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error in messages POST API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
