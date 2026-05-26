import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface Activity {
  tipo: 'venda' | 'cliente' | 'produto'
  descricao: string
  data: string
  valor?: number
}

// GET - Buscar atividades recentes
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
    const activities: Activity[] = []

    // Buscar últimas 5 vendas
    const { data: vendas } = await supabase
      .from('sales')
      .select(`
        id,
        data_venda,
        valor_total,
        customer:customers (
          nome_completo
        )
      `)
      .eq('pharmacy_id', pharmacyId)
      .order('data_venda', { ascending: false })
      .limit(5)

    const typedVendas = (vendas || []) as Array<{ id: string; data_venda: string; valor_total: number | null; customer: Array<{ nome_completo: string }> | null }>
    typedVendas.forEach((venda) => {
      activities.push({
        tipo: 'venda',
        descricao: `Venda para ${venda.customer?.[0]?.nome_completo || 'Cliente'}`,
        data: venda.data_venda,
        valor: venda.valor_total || undefined,
      })
    })

    // Buscar últimos 3 clientes cadastrados
    const { data: clientes } = await supabase
      .from('customers')
      .select('id, nome_completo, created_at')
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(3)

    const typedClientes = (clientes || []) as Array<{ id: string; nome_completo: string; created_at: string }>
    typedClientes.forEach((cliente) => {
      activities.push({
        tipo: 'cliente',
        descricao: `Novo cliente: ${cliente.nome_completo}`,
        data: cliente.created_at,
      })
    })

    // Buscar últimos 2 produtos cadastrados
    const { data: produtos } = await supabase
      .from('products')
      .select('id, descricao, created_at')
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(2)

    const typedProdutos = (produtos || []) as Array<{ id: string; descricao: string; created_at: string }>
    typedProdutos.forEach((produto) => {
      activities.push({
        tipo: 'produto',
        descricao: `Novo produto: ${produto.descricao}`,
        data: produto.created_at,
      })
    })

    // Ordenar todas as atividades por data (mais recente primeiro)
    activities.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())

    // Retornar apenas as 10 mais recentes
    return NextResponse.json({ activities: activities.slice(0, 10) })
  } catch (error) {
    console.error('Erro na API de atividades:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
