import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { productSchema } from '@/lib/validations/product'
import { extractQuantityFromDescription } from '@/lib/products/extract-quantity'
import type { Database } from '@/lib/database.types'

type ProductInsert = Database['public']['Tables']['products']['Insert']

// GET - Listar produtos
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // 2. Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    // A correção principal: fazemos um cast forçado para o TS entender o campo
    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // 3. Capturar parâmetros da URL
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search')
    
    // IMPORTANTE: Definimos um limite padrão (ex: 100) para não travar o navegador,
    // mas a busca no banco continuará sendo global em todos os itens.
    const limitValue = parseInt(searchParams.get('limit') || '100')

    let query = supabase
      .from('products')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .eq('ativo', true)
      .is('deleted_at', null)

    // 4. Lógica de Busca Global (Corrigida)
    if (search) {
      // Usamos .or() para buscar em várias colunas simultaneamente
      // Nota: o ilike precisa dos % internamente na string do Supabase
      query = query.or(
        `descricao.ilike.%${search}%,ean.ilike.%${search}%,categoria.ilike.%${search}%`
      )
    }

    // 5. Ordenação e Limite
    // Se estiver buscando, talvez faça mais sentido ordenar por descrição para o usuário achar mais fácil
    query = query
      .order('descricao', { ascending: true }) 
      .limit(limitValue)

    const { data: products, error } = await query

    if (error) {
      console.error('Erro ao buscar produtos:', error)
      return NextResponse.json({ error: 'Erro ao buscar produtos' }, { status: 500 })
    }

    return NextResponse.json({ products })
  } catch (error) {
    console.error('Erro na API de produtos:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// POST - Criar produto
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
    const validationResult = productSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const productData = validationResult.data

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

    // Verificar se EAN já existe (se fornecido)
    if (productData.ean && productData.ean !== '') {
      const { data: existingProduct } = await supabase
        .from('products')
        .select('id')
        .eq('pharmacy_id', pharmacyId)
        .eq('ean', productData.ean)
        .is('deleted_at', null)
        .single()

      if (existingProduct) {
        return NextResponse.json(
          { error: 'Produto com este EAN já cadastrado' },
          { status: 409 }
        )
      }
    }

    // Fallback: tenta extrair quantidade da descricao quando nao foi informada
    const quantidadeComprimidos =
      productData.quantidade_comprimidos ||
      extractQuantityFromDescription(productData.descricao) ||
      null

    // Criar produto
    const insertData: ProductInsert = {
      pharmacy_id: pharmacyId,
      ean: productData.ean || null,
      descricao: productData.descricao,
      categoria: productData.categoria || null,
      subcategoria: productData.subcategoria || null,
      quantidade_comprimidos: quantidadeComprimidos,
      dosagem_ml: productData.dosagem_ml || null,
      dosagem_unidade: productData.dosagem_unidade || null,
      uso_continuo: productData.uso_continuo ?? false,
      preco_venda: productData.preco_venda || null,
      preco_custo: productData.preco_custo || null,
      ativo: productData.ativo ?? true,
    }

    const { data: newProduct, error } = await supabase
      .from('products')
      .insert(insertData as never)
      .select()
      .single()

    if (error) {
      console.error('Erro ao criar produto:', error)
      return NextResponse.json({ error: 'Erro ao criar produto' }, { status: 500 })
    }

    return NextResponse.json({ product: newProduct }, { status: 201 })
  } catch (error) {
    console.error('Erro na API de produtos:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
