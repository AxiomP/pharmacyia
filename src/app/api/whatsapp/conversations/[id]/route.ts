import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * DELETE /api/whatsapp/conversations/[id]
 * Hard delete: remove messages first (FK), then the conversation
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()

    // 1. Autenticação
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // 2. Buscar pharmacy_id do usuário
    const { data: userData } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (userData as { pharmacy_id: string }).pharmacy_id

    // 3. Verificar se a conversa pertence à farmácia
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (convError || !conversation) {
      return NextResponse.json({ error: 'Conversa não encontrada' }, { status: 404 })
    }

    // 4. Excluir messages primeiro (FK constraint)
    const { error: messagesError } = await supabase
      .from('messages')
      .delete()
      .eq('conversation_id', id)

    if (messagesError) {
      console.error('Erro ao excluir mensagens:', messagesError)
      return NextResponse.json({ error: 'Erro ao excluir mensagens da conversa' }, { status: 500 })
    }

    // 5. Excluir a conversa
    const { error: deleteError } = await supabase
      .from('conversations')
      .delete()
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)

    if (deleteError) {
      console.error('Erro ao excluir conversa:', deleteError)
      return NextResponse.json({ error: 'Erro ao excluir conversa' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erro na API de conversas:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
