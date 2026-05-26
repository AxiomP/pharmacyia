import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { logoutInstance } from '@/lib/evolution'
import type { Database } from '@/lib/database.types'

type PharmacyUpdate = Database['public']['Tables']['pharmacies']['Update']

// Force Node.js runtime
export const runtime = 'nodejs'

// POST - Desconectar WhatsApp via Evolution API
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser()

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

    // Buscar instanceName da farmácia
    const { data: pharmacyData } = await supabase
      .from('pharmacies')
      .select('whatsapp_instance_name')
      .eq('id', pharmacyId)
      .single()

    const instanceName = (pharmacyData as { whatsapp_instance_name: string | null } | null)?.whatsapp_instance_name || undefined

    // Desconectar via Evolution API
    const result = await logoutInstance(instanceName)

    if (!result.success) {
      console.error('Erro ao desconectar Evolution API:', result.error)
      // Continua mesmo se der erro, para limpar o banco de dados
    }

    // Limpar sessão no banco de dados
    const updateData: PharmacyUpdate = {
      whatsapp_connected: false,
      whatsapp_phone: null,
      whatsapp_session_data: null,
    }
    const { error: updateError } = await supabase
      .from('pharmacies')
      .update(updateData as never)
      .eq('id', pharmacyId)

    if (updateError) {
      console.error('Erro ao atualizar banco de dados:', updateError)
    }

    return NextResponse.json({
      success: true,
      message: 'WhatsApp desconectado com sucesso',
    })
  } catch (error) {
    console.error('Erro ao desconectar WhatsApp:', error)
    return NextResponse.json({ error: 'Erro ao desconectar WhatsApp' }, { status: 500 })
  }
}
