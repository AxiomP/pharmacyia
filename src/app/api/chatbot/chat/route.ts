import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  generateResponse,
  formatProductListResponse,
  type PharmacyContext,
  type ConversationContext,
  type ChatbotFaq,
} from '@/lib/chatbot/response-generator'
import { z } from 'zod'
/*import { Database } from '@/types/database'*/
import type { Database } from '@/lib/database.types'

export const runtime = 'nodejs'

type PharmacyRow = Database['public']['Tables']['pharmacies']['Row']
type FaqRow = Database['public']['Tables']['chatbot_faqs']['Row']

const chatRequestSchema = z.object({
  message: z.string().min(1, 'Mensagem não pode estar vazia'),
  customerId: z.string().optional(),
  conversationId: z.string().optional(),
})

/**
 * POST /api/chatbot/chat
 * Processa uma mensagem do usuário e retorna resposta do chatbot
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()

    // Verifica autenticação
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    // Busca dados do usuário e farmácia
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    // Valida request body
    const body = await req.json()
    const validatedData = chatRequestSchema.parse(body)

    // Busca informações da farmácia
    const { data: pharmacy, error: pharmacyError } = await supabase
      .from('pharmacies')
      .select('*')
      .eq('id', (userData as { pharmacy_id: string }).pharmacy_id)
      .single()

    if (pharmacyError || !pharmacy) {
      return NextResponse.json(
        { error: 'Farmácia não encontrada' },
        { status: 404 }
      )
    }

    const typedPharmacy = pharmacy as PharmacyRow

    // Monta contexto da farmácia
    const pharmacyContext: PharmacyContext = {
      pharmacyId: typedPharmacy.id,
      name: typedPharmacy.nome_fantasia || typedPharmacy.razao_social,
      address: typedPharmacy.endereco
        ? `${typedPharmacy.endereco}, ${typedPharmacy.cidade} - ${typedPharmacy.estado}`
        : undefined,
      phone: typedPharmacy.telefone || undefined,
      whatsappPhone: typedPharmacy.whatsapp_phone || undefined,
      openingHours: undefined,
      paymentMethods: ['Dinheiro', 'Cartão', 'PIX'],
    }

    // Busca histórico de conversa se fornecido
    let conversationContext: ConversationContext | undefined

    if (validatedData.conversationId) {
      const { data: messages } = await supabase
        .from('messages')
        .select('content, direction')
        .eq('conversation_id', validatedData.conversationId)
        .order('created_at', { ascending: false })
        .limit(10)

      if (messages) {
        const typedMessages = messages as Array<{ content: string; direction: string }>
        conversationContext = {
          previousMessages: typedMessages.reverse().map((msg) => ({
            role: msg.direction === 'incoming' ? 'user' : 'assistant',
            content: msg.content,
          })),
        }
      }
    }

    // Busca FAQs ativas da farmácia para usar no chatbot
    const { data: faqsData } = await supabase
      .from('chatbot_faqs')
      .select('id, question, answer, keywords, category, is_active')
      .eq('pharmacy_id', (userData as { pharmacy_id: string }).pharmacy_id)
      .eq('is_active', true)
      .order('display_order', { ascending: true })

    type FaqRow = Database['public']['Tables']['chatbot_faqs']['Row']
    const faqs: FaqRow[] = faqsData ?? []
          
    const faqsForAI: ChatbotFaq[] = faqs.map((faq): ChatbotFaq => ({
      id: faq.id,
      question: faq.question,
      answer: faq.answer,
      keywords: faq.keywords ?? [],
      category: faq.category ?? null,
      is_active: faq.is_active ?? false,  // null → false
    }))

    // Gera resposta do chatbot (orchestrator com tool calling cuida de busca de produto)
    const result = await generateResponse(
      validatedData.message,
      pharmacyContext,
      conversationContext,
      faqsForAI,
      supabase
    )

    // PIX e outras tools sao tratadas pelo orchestrator. A resposta ja
    // vem com a chave PIX dentro do texto quando a IA decidiu chamar a tool.
    return NextResponse.json({
      response: result.response,
      intent: result.intent,
      shouldEscalate: result.shouldEscalate,
      matchedFaqId: result.matchedFaqId,
      pixRequested: result.pixRequested,
      pixKey: result.pixRequested ? typedPharmacy.pix_key : undefined,
    })
  } catch (error) {
    console.error('Erro no chatbot:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Erro ao processar mensagem' },
      { status: 500 }
    )
  }
}
