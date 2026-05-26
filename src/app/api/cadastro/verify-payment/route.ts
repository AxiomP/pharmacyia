import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSubscription, mapMPStatusToInternal } from '@/lib/mercadopago'

/**
 * API para verificar status do pagamento após retorno do Mercado Pago
 * e ativar a farmácia se o pagamento foi aprovado
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. Verificar se o usuário está autenticado
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json(
        { error: 'Usuário não autenticado' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { preapprovalId, paymentStatus, externalReference, checkPharmacyStatus } = body

    const supabaseAdmin = createAdminClient()

    // 2. Buscar usuário e farmácia
    const { data: userData, error: userError } = await supabaseAdmin
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'Usuário não encontrado' },
        { status: 404 }
      )
    }

    // Validação multi-tenant: usuário precisa ter farmácia vinculada
    if (!userData.pharmacy_id) {
      return NextResponse.json(
        { error: 'Usuário não possui farmácia vinculada' },
        { status: 400 }
      )
    }

    const { data: pharmacy, error: pharmacyError } = await supabaseAdmin
      .from('pharmacies')
      .select('*')
      .eq('id', userData.pharmacy_id)
      .single()

    if (pharmacyError || !pharmacy) {
      return NextResponse.json(
        { error: 'Farmácia não encontrada' },
        { status: 404 }
      )
    }

    // Verificar se a farmácia tem mp_subscription_id configurado
    if (!pharmacy.mp_subscription_id && pharmacy.status === 'pending_payment') {
      // Farmácia existe mas sem assinatura MP - usuário precisa completar cadastro
      return NextResponse.json({
        status: 'incomplete',
        message: 'Cadastro incompleto. Por favor, finalize o processo de assinatura.',
        redirect: '/cadastro/passo-2',
      })
    }

    // 3. Se só quer verificar status da farmácia (sem parâmetros do MP)
    if (checkPharmacyStatus) {
      return NextResponse.json({
        status: pharmacy.status,
        plan: pharmacy.subscription_plan,
      })
    }

    // 4. Verificar status no Mercado Pago
    let mpStatus = paymentStatus

    // Se temos o preapprovalId, buscar status atualizado no MP
    if (preapprovalId || pharmacy.mp_subscription_id) {
      try {
        const subscriptionId = preapprovalId || pharmacy.mp_subscription_id
        // getSubscription já possui timeout interno de 5s
        const mpSubscription = await getSubscription(subscriptionId)

        if (mpSubscription) {
          mpStatus = mpSubscription.status
        }
      } catch (mpError) {
        const errorMessage = mpError instanceof Error ? mpError.message : 'Unknown error'
        const isTimeout = errorMessage.includes('Timeout')

        console.error('Erro ao buscar assinatura no MP:', {
          error: errorMessage,
          isTimeout,
          subscriptionId: preapprovalId || pharmacy.mp_subscription_id,
        })

        if (isTimeout) {
          // Em timeout, não inventa status novo: devolve o que já está no banco
          return NextResponse.json({
            status: pharmacy.status, // normalmente pending_payment
            message: 'Verificação temporariamente indisponível. Tente novamente em instantes.',
            plan: pharmacy.subscription_plan,
          })
        }

        // Para outros erros, continua usando mpStatus que veio na URL (paymentStatus)
      }
    }

    // 5. Mapear status do MP para status interno
    //const internalStatus = mapMPStatusToInternal(mpStatus || '')
    const internalStatus = mapMPStatusToInternal(mpStatus || paymentStatus || '');  // Fallback para paymentStatus

    // 6. Se pagamento aprovado, ativar farmácia
    if (
      internalStatus === 'active' ||
      ['authorized', 'approved', 'in_process'].includes(mpStatus || '')
    ) {
      const now = new Date()
      const trialEndsAt = new Date()
      trialEndsAt.setDate(trialEndsAt.getDate() + 30)
      
      // Calculamos a data de término da assinatura também (30 dias)
      const subscriptionEndsAt = new Date()
      subscriptionEndsAt.setDate(subscriptionEndsAt.getDate() + 30)

      const { error: updateError } = await supabaseAdmin
        .from('pharmacies')
        .update({
          // MUDANÇA IMPORTANTE: 
          // Se o pagamento foi aprovado, o status deve ser 'active' para alinhar com o Dashboard
          status: 'active', 
          trial_ends_at: trialEndsAt.toISOString(),
          
          // ADIÇÃO: Preenche as colunas que estavam vazias
          subscription_starts_at: now.toISOString(),
          subscription_ends_at: subscriptionEndsAt.toISOString(),
        })
        .eq('id', pharmacy.id)

      if (updateError) {
        console.error('Erro ao atualizar farmácia:', updateError)
        return NextResponse.json(
          { error: 'Erro ao ativar farmácia' },
          { status: 500 },
        )
      }

      return NextResponse.json({
        status: 'active',
        message: 'Farmácia ativada com sucesso!',
        plan: pharmacy.subscription_plan,
      })
    }

    // 7. Se pagamento pendente
    if (internalStatus === 'pending' || mpStatus === 'pending') {
      return NextResponse.json({
        status: 'pending',
        message: 'Pagamento em processamento',
        plan: pharmacy.subscription_plan,
      })
    }


    // 8. Se pagamento falhou ou foi cancelado
    return NextResponse.json({
      status: 'error',
      message: 'Pagamento não foi aprovado. Por favor, tente novamente.',
      mpStatus: mpStatus,
    })
  } catch (error) {
    console.error('Erro ao verificar pagamento:', error)
    return NextResponse.json(
      { error: 'Erro ao processar verificação' },
      { status: 500 }
    )
  }
}
