import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateRepurchasePredictions } from '@/lib/ai/repurchase-predictor'

export const runtime = 'nodejs'

/**
 * GET /api/ai/repurchase-suggestions
 * Retorna sugestões de clientes para contatar sobre recompra
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // Verifica autenticação
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    // Busca dados do usuário e farmácia
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    // Gera predições de recompra
    const predictions = await generateRepurchasePredictions((userData as { pharmacy_id: string }).pharmacy_id)

    // Pega query params para filtros opcionais
    const searchParams = req.nextUrl.searchParams
    const urgency = searchParams.get('urgency')
    const limit = parseInt(searchParams.get('limit') || '20', 10)

    let filteredPredictions = predictions

    // Filtra por urgência se especificado
    if (urgency && ['low', 'medium', 'high'].includes(urgency)) {
      filteredPredictions = filteredPredictions.filter(
        (p) => p.urgency === urgency
      )
    }

    // Limita quantidade de resultados
    filteredPredictions = filteredPredictions.slice(0, limit)

    // Estatísticas gerais
    const stats = {
      total: predictions.length,
      high: predictions.filter((p) => p.urgency === 'high').length,
      medium: predictions.filter((p) => p.urgency === 'medium').length,
      low: predictions.filter((p) => p.urgency === 'low').length,
    }

    return NextResponse.json({
      predictions: filteredPredictions,
      stats,
    })
  } catch (error) {
    console.error('Erro ao gerar sugestões de recompra:', error)
    return NextResponse.json(
      { error: 'Erro ao gerar sugestões de recompra' },
      { status: 500 }
    )
  }
}
