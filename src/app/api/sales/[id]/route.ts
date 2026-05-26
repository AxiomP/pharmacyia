import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/database.types'

type SaleUpdate = Database['public']['Tables']['sales']['Update']

// GET - Buscar venda por ID com itens
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { id } = await params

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

    // Buscar venda com cliente e itens
    // Buscar venda com cliente e itens
    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .select(`
        *,
        customer:customers (
          id,
          nome_completo,
          cpf,
          telefone,
          email
        ),
        items:sale_items (
          id,
          product_id,
          product_descricao,
          product_ean,
          quantidade,
          preco_unitario,
          preco_total,
          quantidade_comprimidos,
          dosagem_ml
        )
      `)
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (saleError || !sale) {
      return NextResponse.json(
        { error: 'Venda não encontrada' },
        { status: 404 }
      )
    }

    return NextResponse.json({ sale })
  } catch (error) {
    console.error('Erro ao buscar venda:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// DELETE - Cancelar venda (soft delete via status)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { id } = await params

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

    // Verificar se a venda existe e pertence a esta farmácia
    const { data: existingSale } = await supabase
      .from('sales')
      .select('id, status')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (!existingSale) {
      return NextResponse.json(
        { error: 'Venda não encontrada' },
        { status: 404 }
      )
    }

    // Atualizar status para cancelada
    const updateData: SaleUpdate = { status: 'cancelada' }
    const { error: updateError } = await supabase
      .from('sales')
      .update(updateData as never)
      .eq('id', id)

    if (updateError) {
      console.error('Erro ao cancelar venda:', updateError)
      return NextResponse.json(
        { error: 'Erro ao cancelar venda' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, message: 'Venda cancelada com sucesso' })
  } catch (error) {
    console.error('Erro ao cancelar venda:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
