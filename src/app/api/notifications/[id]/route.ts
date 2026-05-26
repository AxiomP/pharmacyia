import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/database.types'

type NotificationUpdate = Database['public']['Tables']['notifications']['Update']

// PATCH - Marcar notificação como lida
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser()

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

    const { id: notificationId } = await params

    // Verificar se a notificação pertence à farmácia do usuário
    const { data: notification, error: fetchError } = await supabase
      .from('notifications')
      .select('id, pharmacy_id')
      .eq('id', notificationId)
      .eq('pharmacy_id', (user as { pharmacy_id: string }).pharmacy_id)
      .single()

    if (fetchError || !notification) {
      return NextResponse.json({ error: 'Notificação não encontrada' }, { status: 404 })
    }

    // Marcar como lida
    const updateData: NotificationUpdate = { read: true }
    const { data: updatedNotification, error: updateError } = await supabase
      .from('notifications')
      .update(updateData as never)
      .eq('id', notificationId)
      .select()
      .single()

    if (updateError) {
      console.error('Erro ao atualizar notificação:', updateError)
      return NextResponse.json({ error: 'Erro ao atualizar notificação' }, { status: 500 })
    }

    return NextResponse.json({ notification: updatedNotification })
  } catch (error) {
    console.error('Erro na API de notificações:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// DELETE - Deletar notificação
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser()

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

    const { id: notificationId } = await params

    // Verificar se a notificação pertence à farmácia do usuário e deletar
    const { error: deleteError } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId)
      .eq('pharmacy_id', (user as { pharmacy_id: string }).pharmacy_id)

    if (deleteError) {
      console.error('Erro ao deletar notificação:', deleteError)
      return NextResponse.json({ error: 'Erro ao deletar notificação' }, { status: 500 })
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('Erro na API de notificações:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
