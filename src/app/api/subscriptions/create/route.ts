import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createSubscription, MP_PLAN_IDS } from '@/lib/mercadopago'
import { PLANS, PlanId } from '@/lib/subscription'
import { z } from 'zod'
import type { Database } from '@/lib/database.types'

type SubscriptionInsert = Database['public']['Tables']['subscriptions']['Insert']

const createSubscriptionSchema = z.object({
  planId: z.enum(['basic', 'premium']),
})

// POST - Criar assinatura no Mercado Pago
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar farmácia
    const { data: pharmacyData, error: pharmacyError } = await supabase
      .from('pharmacies')
      .select('*')
      .eq('id', pharmacyId)
      .single()

    const pharmacy = pharmacyData as { status: string; email: string; nome_fantasia: string | null; razao_social: string } | null
    if (pharmacyError || !pharmacy) {
      return NextResponse.json({ error: 'Farmácia não encontrada' }, { status: 404 })
    }

    // Validar body
    const body = await request.json()
    const validationResult = createSubscriptionSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const { planId } = validationResult.data

    // Verificar se já existe assinatura ativa
    if (pharmacy.status === 'active') {
      return NextResponse.json(
        { error: 'Já existe uma assinatura ativa. Cancele a atual antes de criar uma nova.' },
        { status: 400 }
      )
    }

    // Verificar se as credenciais do Mercado Pago estão configuradas
    if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
      // Em desenvolvimento, simular criação
      if (process.env.NODE_ENV === 'development') {
        return NextResponse.json({
          message: 'Ambiente de desenvolvimento - simular checkout',
          initPoint: `http://pharmacyia.com.br/dashboard/configuracoes?tab=assinatura&status=success&plan=${planId}`,
          subscriptionId: 'dev-subscription-' + Date.now(),
        })
      }
      return NextResponse.json(
        { error: 'Gateway de pagamento não configurado' },
        { status: 500 }
      )
    }

    // Criar assinatura no Mercado Pago
    const plan = PLANS[planId as PlanId]

    const result = await createSubscription({
      pharmacyId,
      pharmacyEmail: pharmacy.email,
      pharmacyName: pharmacy.nome_fantasia || pharmacy.razao_social,
      planId: planId as PlanId,
    })

    // Salvar assinatura pendente no banco
    const subscriptionData: SubscriptionInsert = {
      pharmacy_id: pharmacyId,
      plan: planId,
      valor: plan.price,
      status: 'pending',
      started_at: new Date().toISOString(),
      mp_subscription_id: result.subscriptionId,
    }
    const { error: subscriptionError } = await supabase
      .from('subscriptions')
      .insert(subscriptionData as never)

    if (subscriptionError) {
      console.error('Erro ao salvar assinatura:', subscriptionError)
      // Não falhar - a assinatura foi criada no MP
    }

    return NextResponse.json({
      message: 'Assinatura criada com sucesso',
      initPoint: result.initPoint,
      subscriptionId: result.subscriptionId,
    })
  } catch (error) {
    console.error('Erro ao criar assinatura:', error)
    return NextResponse.json({ error: 'Erro ao criar assinatura' }, { status: 500 })
  }
}
