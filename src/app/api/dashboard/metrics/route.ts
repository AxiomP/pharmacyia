import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET - Buscar métricas do dashboard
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

    // 1. Total de Clientes Ativos
    const { count: totalClientes } = await supabase
      .from('customers')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)

    // 2. Total de Produtos Ativos
    const { count: totalProdutos } = await supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacyId)
      .eq('ativo', true)
      .is('deleted_at', null)

    // 3. Vendas do Mês Atual
    const { data: vendasMesData, error: vendasError } = await supabase
      .from('sales')
      .select('valor_total')
      .eq('pharmacy_id', pharmacyId)
      .eq('status', 'concluida')
      .gte('data_venda', startOfMonth.toISOString())

    if (vendasError) {
      console.error('Erro ao buscar vendas:', vendasError)
    }

    const typedVendasMesData = (vendasMesData || []) as Array<{ valor_total: number | null }>

    const vendasMes = {
      quantidade: typedVendasMesData.length,
      valorTotal: typedVendasMesData.reduce((sum, v) => sum + (v.valor_total || 0), 0),
    }

    // 4. Ticket Médio
    const ticketMedio = vendasMes.quantidade > 0
      ? vendasMes.valorTotal / vendasMes.quantidade
      : 0

    // 5. Taxa de Recompra
    // Clientes que compraram este mês
    const { data: clientesMes } = await supabase
      .from('sales')
      .select('customer_id')
      .eq('pharmacy_id', pharmacyId)
      .gte('data_venda', startOfMonth.toISOString())

    const typedClientesMes = (clientesMes || []) as Array<{ customer_id: string | null }>
    const clientesUnicos = new Set(typedClientesMes.map(s => s.customer_id).filter(Boolean))

    // Verificar quantos desses clientes já compraram antes deste mês
    let clientesRecorrentes = 0
    if (clientesUnicos.size > 0) {
      const { data: clientesAntigos } = await supabase
        .from('customers')
        .select('id')
        .eq('pharmacy_id', pharmacyId)
        .in('id', Array.from(clientesUnicos))
        .lt('primeira_compra_at', startOfMonth.toISOString())

      clientesRecorrentes = clientesAntigos?.length || 0
    }

    const taxaRecompra = clientesUnicos.size > 0
      ? (clientesRecorrentes / clientesUnicos.size) * 100
      : 0

    // Retornar métricas
    return NextResponse.json({
      totalClientes: totalClientes || 0,
      totalProdutos: totalProdutos || 0,
      vendasMes,
      ticketMedio,
      taxaRecompra: Math.round(taxaRecompra * 10) / 10, // 1 casa decimal
    })
  } catch (error) {
    console.error('Erro na API de métricas:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
