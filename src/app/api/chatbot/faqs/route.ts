import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { chatbotFaqCreateSchema } from '@/lib/validations/chatbot'
import type { Database } from '@/lib/database.types'

type ChatbotFaqInsert = Database['public']['Tables']['chatbot_faqs']['Insert']

// GET - Listar FAQs
export async function GET() {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar usuário no Supabase
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar FAQs da farmácia
    const { data: faqs, error } = await supabase
      .from('chatbot_faqs')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Erro ao buscar FAQs:', error)
      return NextResponse.json({ error: 'Erro ao buscar FAQs' }, { status: 500 })
    }

    return NextResponse.json({ faqs })
  } catch (error) {
    console.error('Erro na API de FAQs:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// POST - Criar FAQ
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await request.json()

    // Validar dados
    const validationResult = chatbotFaqCreateSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const faqData = validationResult.data

    // Buscar usuário no Supabase
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar a maior ordem atual para posicionar a nova FAQ no final
    const { data: lastFaq } = await supabase
      .from('chatbot_faqs')
      .select('display_order')
      .eq('pharmacy_id', pharmacyId)
      .order('display_order', { ascending: false })
      .limit(1)
      .single()

    const nextOrder = lastFaq ? (lastFaq as { display_order: number }).display_order + 1 : 0

    // Criar FAQ
    const insertData: ChatbotFaqInsert = {
      pharmacy_id: pharmacyId,
      question: faqData.question,
      answer: faqData.answer,
      keywords: faqData.keywords || [],
      category: faqData.category || null,
      is_active: faqData.is_active ?? true,
      display_order: faqData.display_order ?? nextOrder,
    }
    const { data: newFaq, error } = await supabase
      .from('chatbot_faqs')
      .insert(insertData as never)
      .select()
      .single()

    if (error) {
      console.error('Erro ao criar FAQ:', error)
      return NextResponse.json({ error: 'Erro ao criar FAQ' }, { status: 500 })
    }

    return NextResponse.json({ faq: newFaq }, { status: 201 })
  } catch (error) {
    console.error('Erro na API de FAQs:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
