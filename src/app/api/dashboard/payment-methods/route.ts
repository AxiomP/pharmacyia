import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// GET - Buscar distribuição de métodos de pagamento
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

    // Buscar vendas do mês com método de pagamento
    const { data: vendas } = await supabase
      .from('sales')
      .select('metodo_pagamento, valor_total')
      .eq('pharmacy_id', pharmacyId)
      .eq('status', 'concluida')
      .gte('data_venda', startOfMonth.toISOString())

    const typedVendas = (vendas || []) as Array<{ metodo_pagamento: string | null; valor_total: number | null }>

    // Agregar por método de pagamento
    const paymentMap = new Map<string, number>()

    typedVendas.forEach((venda) => {
      const metodo = venda.metodo_pagamento || 'Outro'
      const current = paymentMap.get(metodo) || 0
      paymentMap.set(metodo, current + (venda.valor_total || 0))
    })

    // Mapear nomes amigáveis
    const methodNames: Record<string, string> = {
      'dinheiro': 'Dinheiro',
      'cartao_credito': 'Crédito',
      'cartao_debito': 'Débito',
      'pix': 'PIX',
      'outro': 'Outro',
      'Outro': 'Outro',
    }

    // Cores para cada método
    const colors: Record<string, string> = {
      'Dinheiro': '#10B981',
      'Crédito': '#3B82F6',
      'Débito': '#8B5CF6',
      'PIX': '#06B6D4',
      'Outro': '#6B7280',
    }

    // Converter para array
    const paymentMethods = Array.from(paymentMap.entries()).map(([metodo, valor]) => {
      const name = methodNames[metodo] || metodo
      return {
        name,
        value: valor,
        color: colors[name] || '#6B7280',
      }
    })

    return NextResponse.json({ paymentMethods })
  } catch (error) {
    console.error('Erro na API de métodos de pagamento:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
