import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { productSchema } from '@/lib/validations/product'
import type { Database } from '@/lib/database.types'

type ProductUpdate = Database['public']['Tables']['products']['Update']

// GET - Buscar produto por ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar produto
    const { data: product, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .single()

    if (error || !product) {
      return NextResponse.json({ error: 'Produto não encontrado' }, { status: 404 })
    }

    return NextResponse.json({ product })
  } catch (error) {
    console.error('Erro ao buscar produto:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// PUT - Atualizar produto
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const validationResult = productSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const productData = validationResult.data

    // Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Verificar se o produto existe e pertence à farmácia
    const { data: existingProduct } = await supabase
      .from('products')
      .select('id')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .single()

    if (!existingProduct) {
      return NextResponse.json({ error: 'Produto não encontrado' }, { status: 404 })
    }

    // Verificar se EAN já está cadastrado em outro produto (se fornecido)
    if (productData.ean && productData.ean !== '') {
      const { data: duplicateEan } = await supabase
        .from('products')
        .select('id')
        .eq('pharmacy_id', pharmacyId)
        .eq('ean', productData.ean)
        .neq('id', id)
        .is('deleted_at', null)
        .single()

      if (duplicateEan) {
        return NextResponse.json(
          { error: 'Já existe outro produto com este EAN' },
          { status: 409 }
        )
      }
    }

    // Atualizar produto
    const updateData: ProductUpdate = {
      ean: productData.ean || null,
      descricao: productData.descricao,
      categoria: productData.categoria || null,
      subcategoria: productData.subcategoria || null,
      quantidade_comprimidos: productData.quantidade_comprimidos || null,
      dosagem_ml: productData.dosagem_ml || null,
      dosagem_unidade: productData.dosagem_unidade || null,
      uso_continuo: productData.uso_continuo ?? false,
      preco_venda: productData.preco_venda || null,
      preco_custo: productData.preco_custo || null,
      ativo: productData.ativo ?? true,
      updated_at: new Date().toISOString(),
    }

    const { data: updatedProduct, error } = await supabase
      .from('products')
      .update(updateData as never)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Erro ao atualizar produto:', error)
      return NextResponse.json({ error: 'Erro ao atualizar produto' }, { status: 500 })
    }

    return NextResponse.json({ product: updatedProduct })
  } catch (error) {
    console.error('Erro na API de produtos:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// DELETE - Soft delete do produto
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Soft delete (atualizar deleted_at)
    const deleteData: ProductUpdate = { deleted_at: new Date().toISOString() }
    const { data: deletedRows, error } = await supabase
      .from('products')
      .update(deleteData as never)
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .select('id')

    if (error) {
      console.error('Erro ao excluir produto:', error)
      return NextResponse.json({ error: 'Erro ao excluir produto' }, { status: 500 })
    }

    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json({ error: 'Registro não encontrado ou sem permissão' }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erro na API de produtos:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
