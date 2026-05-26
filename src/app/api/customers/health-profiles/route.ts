import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

/**
 * GET /api/customers/health-profiles?customerId=xxx
 * Lista perfis de saude de um cliente
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })
    }

    const customerId = request.nextUrl.searchParams.get('customerId')
    if (!customerId) {
      return NextResponse.json({ error: 'customerId obrigatorio' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('customer_health_profiles' as any)
      .select('*')
      .eq('customer_id', customerId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ data })
  } catch (error) {
    console.error('[API] Erro ao buscar perfis de saude:', error)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}

/**
 * POST /api/customers/health-profiles
 * Adiciona condicao de saude manualmente
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: dbUser } = await admin
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (!dbUser?.pharmacy_id) {
      return NextResponse.json({ error: 'Farmacia nao encontrada' }, { status: 404 })
    }

    const body = await request.json()
    const { customerId, conditionType, details } = body

    if (!customerId || !conditionType) {
      return NextResponse.json({ error: 'customerId e conditionType obrigatorios' }, { status: 400 })
    }

    const { data, error } = await admin
      .from('customer_health_profiles' as any)
      .upsert(
        {
          pharmacy_id: dbUser.pharmacy_id,
          customer_id: customerId,
          condition_type: conditionType,
          condition_details: details ? { details } : {},
          detected_from: 'manual',
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'pharmacy_id,customer_id,condition_type' }
      )
      .select()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ data })
  } catch (error) {
    console.error('[API] Erro ao criar perfil de saude:', error)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}

/**
 * DELETE /api/customers/health-profiles?id=xxx
 * Remove (desativa) condicao de saude
 */
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })
    }

    const profileId = request.nextUrl.searchParams.get('id')
    if (!profileId) {
      return NextResponse.json({ error: 'id obrigatorio' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { error } = await admin
      .from('customer_health_profiles' as any)
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', profileId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[API] Erro ao remover perfil de saude:', error)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
