import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSubscriptionInfo, PLANS } from '@/lib/subscription'

// GET - Obter status da assinatura
export async function GET() {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar usuário e farmácia
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar dados da farmácia
    const { data: pharmacyData, error: pharmacyError } = await supabase
      .from('pharmacies')
      .select('*')
      .eq('id', pharmacyId)
      .single()

    const pharmacy = pharmacyData as { status: string; subscription_plan: string | null } | null
    if (pharmacyError || !pharmacy) {
      return NextResponse.json({ error: 'Farmácia não encontrada' }, { status: 404 })
    }

    // Buscar assinatura ativa (se existir)
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .order('created_at', { ascending: false })
      .limit(1)

    const activeSubscription = subscriptions?.[0] || null

    // Buscar histórico de pagamentos
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .order('created_at', { ascending: false })
      .limit(10)

    // Obter informações de assinatura
    const subscriptionInfo = getSubscriptionInfo(pharmacy as any)

    // Obter detalhes do plano atual
    const currentPlan = pharmacy.subscription_plan
      ? PLANS[pharmacy.subscription_plan as keyof typeof PLANS]
      : null

    return NextResponse.json({
      subscription: {
        ...subscriptionInfo,
        pharmacyStatus: pharmacy.status,
        plan: currentPlan,
        planId: pharmacy.subscription_plan,
        activeSubscription,
      },
      payments: payments || [],
      plans: PLANS,
    })
  } catch (error) {
    console.error('Erro na API de assinatura:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
