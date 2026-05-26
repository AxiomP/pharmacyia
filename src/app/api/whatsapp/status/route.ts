import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isConnectedWithRetry } from '@/lib/evolution'

// Force Node.js runtime
export const runtime = 'nodejs'

// GET - Verificar status da conexão WhatsApp via Evolution API
export async function GET(request: NextRequest) {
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

    // Buscar status no banco de dados
    const { data: pharmacy } = await supabase
      .from('pharmacies')
      .select('whatsapp_connected, whatsapp_phone, whatsapp_instance_name')
      .eq('id', pharmacyId)
      .single()

    const typedPharmacy = pharmacy as { whatsapp_connected: boolean | null; whatsapp_phone: string | null; whatsapp_instance_name: string | null } | null
    const instanceName = typedPharmacy?.whatsapp_instance_name || undefined

    // Verificar estado de conexão via Evolution API com retry
    // Isso ajuda quando o servidor reinicia e a Evolution API demora para responder
    const { connected, state } = await isConnectedWithRetry(instanceName, 3, 1000)

    // Se estava conectado no banco mas Evolution API falhou, ainda confiamos no banco
    // por um curto período (reconexão automática)
    const effectiveConnected = connected || (typedPharmacy?.whatsapp_connected && state !== 'close')

    return NextResponse.json({
      connected: effectiveConnected,
      phone: typedPharmacy?.whatsapp_phone || null,
      clientReady: connected,
      state: state,
    })
  } catch (error) {
    console.error('Erro ao verificar status WhatsApp:', error)
    return NextResponse.json({ error: 'Erro ao verificar status' }, { status: 500 })
  }
}
