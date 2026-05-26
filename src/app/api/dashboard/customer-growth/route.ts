import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET - Buscar crescimento de clientes nos últimos 6 meses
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

    // Calcular últimos 6 meses
    const today = new Date()
    const sixMonthsAgo = new Date(today)
    sixMonthsAgo.setMonth(today.getMonth() - 5)
    sixMonthsAgo.setDate(1)
    sixMonthsAgo.setHours(0, 0, 0, 0)

    // Buscar clientes criados nos últimos 6 meses
    const { data: clientes } = await supabase
      .from('customers')
      .select('created_at')
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .gte('created_at', sixMonthsAgo.toISOString())

    const typedClientes = (clientes || []) as Array<{ created_at: string }>

    // Criar mapa de clientes por mês
    const customersByMonth = new Map<string, number>()

    // Inicializar todos os 6 meses com 0
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    for (let i = 0; i < 6; i++) {
      const date = new Date(sixMonthsAgo)
      date.setMonth(sixMonthsAgo.getMonth() + i)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      customersByMonth.set(monthKey, 0)
    }

    // Contar clientes por mês
    typedClientes.forEach((cliente) => {
      const date = new Date(cliente.created_at)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      if (customersByMonth.has(monthKey)) {
        const current = customersByMonth.get(monthKey) || 0
        customersByMonth.set(monthKey, current + 1)
      }
    })

    // Converter para array
    const customerGrowth = Array.from(customersByMonth.entries()).map(([monthKey, count]) => {
      const [year, month] = monthKey.split('-')
      return {
        mes: monthNames[parseInt(month) - 1],
        clientes: count,
      }
    })

    return NextResponse.json({ customerGrowth })
  } catch (error) {
    console.error('Erro na API de crescimento de clientes:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
