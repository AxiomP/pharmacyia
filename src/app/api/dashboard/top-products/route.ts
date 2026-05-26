import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface TopProduct {
  product_id: string
  descricao: string
  quantidade_vendida: number
  valor_total: number
}

// GET - Buscar produtos mais vendidos
export async function GET(request: NextRequest) {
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

    // Data de início do mês atual
    const startOfMonth = new Date()
    startOfMonth.setDate(1)
    startOfMonth.setHours(0, 0, 0, 0)

    // Buscar todas as vendas do mês
    const { data: vendas } = await supabase
      .from('sales')
      .select('id')
      .eq('pharmacy_id', pharmacyId)
      .eq('status', 'concluida')
      .gte('data_venda', startOfMonth.toISOString())

    const typedVendas = (vendas || []) as Array<{ id: string }>
    if (typedVendas.length === 0) {
      return NextResponse.json({ topProducts: [] })
    }

    const saleIds = typedVendas.map(v => v.id)

    // Buscar itens dessas vendas
    const { data: saleItems } = await supabase
      .from('sale_items')
      .select('product_id, product_descricao, quantidade, preco_total')
      .in('sale_id', saleIds)

    const typedSaleItems = (saleItems || []) as Array<{ product_id: string | null; product_descricao: string | null; quantidade: number; preco_total: number | null }>
    if (typedSaleItems.length === 0) {
      return NextResponse.json({ topProducts: [] })
    }

    // Agregar por produto
    const productMap = new Map<string, TopProduct>()

    typedSaleItems.forEach((item) => {
      if (!item.product_id) return

      if (productMap.has(item.product_id)) {
        const existing = productMap.get(item.product_id)!
        existing.quantidade_vendida += item.quantidade
        existing.valor_total += (item.preco_total || 0)
      } else {
        productMap.set(item.product_id, {
          product_id: item.product_id,
          descricao: item.product_descricao || 'Produto Desconhecido',
          quantidade_vendida: item.quantidade,
          valor_total: item.preco_total || 0,
        })
      }
    })

    // Converter para array e ordenar por quantidade vendida
    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.quantidade_vendida - a.quantidade_vendida)
      .slice(0, 5) // Top 5

    return NextResponse.json({ topProducts })
  } catch (error) {
    console.error('Erro na API de top produtos:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
