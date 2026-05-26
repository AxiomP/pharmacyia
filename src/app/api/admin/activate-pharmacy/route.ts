import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * API para ativação manual de farmácias
 * Apenas usuários com role 'admin' podem usar este endpoint
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const supabaseAdmin = createAdminClient()

    // 1. Verificar se usuário está autenticado
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    // 2. Verificar se usuário é admin (usando admin client para bypassar RLS)
    const { data: userData, error: userError } = await supabaseAdmin
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    if ((userData as { role: string }).role !== 'admin') {
      return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })
    }

    // 3. Obter parâmetros da requisição
    const body = await request.json()
    const { pharmacyId, plan = 'basic', days = 30 } = body

    if (!pharmacyId) {
      return NextResponse.json(
        { error: 'ID da farmácia é obrigatório' },
        { status: 400 }
      )
    }

    // 4. Ativar farmácia usando admin client (bypassa RLS)
    const trialEndsAt = new Date()
    trialEndsAt.setDate(trialEndsAt.getDate() + days)

    const { data: pharmacy, error: updateError } = await supabaseAdmin
      .from('pharmacies')
      .update({
        status: 'active',
        subscription_plan: plan,
        trial_ends_at: trialEndsAt.toISOString(),
      })
      .eq('id', pharmacyId)
      .select()
      .single()

    if (updateError) {
      console.error('Erro ao ativar farmácia:', updateError)
      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Farmácia ativada com sucesso',
      pharmacy: {
        id: pharmacy.id,
        nome_fantasia: pharmacy.nome_fantasia,
        status: pharmacy.status,
        subscription_plan: pharmacy.subscription_plan,
        trial_ends_at: pharmacy.trial_ends_at,
      },
    })
  } catch (error) {
    console.error('Erro ao processar ativação:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisição' },
      { status: 500 }
    )
  }
}
