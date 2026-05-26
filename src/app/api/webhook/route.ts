import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(request: NextRequest) {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('[MP Webhook] Nova requisição recebida')

  try {
    const body = await request.text()  // ← FIX 1: raw body
    let payload
    try {
      payload = JSON.parse(body)
    } catch {
      console.log('[MP Webhook] Payload inválido')
      return NextResponse.json({ received: true })
    }

    console.log('[MP Webhook] Payload:', JSON.stringify(payload, null, 2))

    const type = payload.type
    const dataId = payload.data?.id
    const action = payload.action

    console.log('[MP Webhook] Extraído:', { type, dataId, action })

    if (type === 'subscription_preapproval' && dataId) {
      console.log('[MP Webhook] Processando subscription_preapproval...')

      const supabase = createAdminClient()

      // DEBUG: Listar TODAS as farmácias com mp_subscription_id
      const { data: allPharmacies, error: listError } = await supabase
        .from('pharmacies')
        .select('id, nome_fantasia, status, mp_subscription_id')

      console.log('[MP Webhook] Todas farmácias:', allPharmacies)
      if (listError) console.log('[MP Webhook] Erro ao listar:', listError)

      // Buscar farmácia pelo mp_subscription_id
      const { data: pharmacy, error: findError } = await supabase
        .from('pharmacies')
        .select('id, nome_fantasia, status, mp_subscription_id')
        .eq('mp_subscription_id', dataId)
        .single()

      console.log('[MP Webhook] Busca por mp_subscription_id:', dataId)
      console.log('[MP Webhook] Resultado:', { pharmacy, findError })

      if (findError || !pharmacy) {
        console.error('[MP Webhook] ❌ Farmácia NÃO encontrada!')

        // DEBUG: Mostrar farmácias com pending_payment
        const { data: pendingPharmacies } = await supabase
          .from('pharmacies')
          .select('id, nome_fantasia, mp_subscription_id, status')
          .eq('status', 'pending_payment')

        console.log('[MP Webhook] Farmácias pending_payment:', pendingPharmacies)

        return NextResponse.json({
          received: true,
          warning: 'pharmacy_not_found',
          searched_id: dataId,
          pending_pharmacies: pendingPharmacies
        })
      }

      // ATUALIZAÇÃO SIMPLES (só status!)
      const { data: updated, error: updateError } = await supabase
        .from('pharmacies')
        .update({
          status: 'active'  // ← SÓ STATUS!
        })
        .eq('id', pharmacy.id)
        .select()

      if (updateError) {
        console.error('[MP Webhook] ❌ Erro ao atualizar:', updateError)
      } else {
        console.log('[MP Webhook] ✅ STATUS ATIVO:', updated)
      }

      // Subscriptions (FIX TS: try/catch manual)
      try {
        const { error: subError } = await supabase
          .from('subscriptions')
          .update({ status: 'active' })
          .eq('mp_subscription_id', dataId)

        if (subError) {
          console.log('[MP Webhook] Aviso subscriptions:', subError.message)
        }
      } catch (subErr) {
        console.log('[MP Webhook] Subscriptions ignorada:', subErr)
      }

    } else {
      console.log('[MP Webhook] Tipo não tratado ou sem dataId')
    }

    console.log('[MP Webhook] ✅ Resposta 200 OK')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    return NextResponse.json({ received: true })

  } catch (error) {
    console.error('[MP Webhook] ❌ Erro:', error)
    return NextResponse.json({ received: true })
  }
}

export async function GET() {
  return NextResponse.json({ status: 'ok', endpoint: '/api/webhook' })
}
