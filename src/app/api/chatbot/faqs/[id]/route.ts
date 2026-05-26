import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { chatbotFaqUpdateSchema } from '@/lib/validations/chatbot'
import type { Database } from '@/lib/database.types'

type ChatbotFaqUpdate = Database['public']['Tables']['chatbot_faqs']['Update']

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET - Buscar FAQ específica
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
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

    // Buscar FAQ
    const { data: faq, error } = await supabase
      .from('chatbot_faqs')
      .select('*')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (error || !faq) {
      return NextResponse.json({ error: 'FAQ não encontrada' }, { status: 404 })
    }

    return NextResponse.json({ faq })
  } catch (error) {
    console.error('Erro na API de FAQ:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// PATCH - Atualizar FAQ
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await request.json()

    // Validar dados
    const validationResult = chatbotFaqUpdateSchema.safeParse(body)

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

    // Verificar se FAQ existe e pertence à farmácia
    const { data: existingFaq } = await supabase
      .from('chatbot_faqs')
      .select('id')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (!existingFaq) {
      return NextResponse.json({ error: 'FAQ não encontrada' }, { status: 404 })
    }

    // Atualizar FAQ
    const updateData: ChatbotFaqUpdate = {
      question: faqData.question,
      answer: faqData.answer,
      keywords: faqData.keywords,
      category: faqData.category,
      is_active: faqData.is_active,
      display_order: faqData.display_order,
    }
    const { data: updatedFaq, error } = await supabase
      .from('chatbot_faqs')
      .update(updateData as never)
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .select()
      .single()

    if (error) {
      console.error('Erro ao atualizar FAQ:', error)
      return NextResponse.json({ error: 'Erro ao atualizar FAQ' }, { status: 500 })
    }

    return NextResponse.json({ faq: updatedFaq })
  } catch (error) {
    console.error('Erro na API de FAQ:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// DELETE - Deletar FAQ
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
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

    // Verificar se FAQ existe e pertence à farmácia
    const { data: existingFaq } = await supabase
      .from('chatbot_faqs')
      .select('id')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (!existingFaq) {
      return NextResponse.json({ error: 'FAQ não encontrada' }, { status: 404 })
    }

    // Deletar FAQ (hard delete - não há necessidade de soft delete para FAQs)
    const { error } = await supabase
      .from('chatbot_faqs')
      .delete()
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)

    if (error) {
      console.error('Erro ao deletar FAQ:', error)
      return NextResponse.json({ error: 'Erro ao deletar FAQ' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erro na API de FAQ:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
