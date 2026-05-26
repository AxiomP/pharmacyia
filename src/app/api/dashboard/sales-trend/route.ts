import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET - Buscar tendência de vendas dos últimos 7 dias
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

    // Calcular últimos 7 dias
    const today = new Date()
    const sevenDaysAgo = new Date(today)
    sevenDaysAgo.setDate(today.getDate() - 6)
    sevenDaysAgo.setHours(0, 0, 0, 0)

    // Buscar vendas dos últimos 7 dias
    const { data: vendas } = await supabase
      .from('sales')
      .select('data_venda, valor_total')
      .eq('pharmacy_id', pharmacyId)
      .eq('status', 'concluida')
      .gte('data_venda', sevenDaysAgo.toISOString())

    const typedVendas = (vendas || []) as Array<{ data_venda: string; valor_total: number | null }>

    // Criar mapa de vendas por dia
    const salesByDay = new Map<string, number>()

    // Inicializar todos os 7 dias com 0
    for (let i = 0; i < 7; i++) {
      const date = new Date(sevenDaysAgo)
      date.setDate(sevenDaysAgo.getDate() + i)
      const dateKey = date.toISOString().split('T')[0]
      salesByDay.set(dateKey, 0)
    }

    // Somar vendas por dia
    typedVendas.forEach((venda) => {
      const dateKey = venda.data_venda.split('T')[0]
      const current = salesByDay.get(dateKey) || 0
      salesByDay.set(dateKey, current + (venda.valor_total || 0))
    })

    // Converter para array com nomes dos dias
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
    const salesTrend = Array.from(salesByDay.entries()).map(([date, valor]) => {
      const d = new Date(date + 'T12:00:00')
      return {
        dia: dayNames[d.getDay()],
        valor,
      }
    })

    return NextResponse.json({ salesTrend })
  } catch (error) {
    console.error('Erro na API de tendência de vendas:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
