import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchQrCode, getConnectionState, isConnected } from '@/lib/evolution'

// Force Node.js runtime
export const runtime = 'nodejs'

/**
 * GET /api/whatsapp/qr-code
 * Retorna o QR Code atual da Evolution API
 */
export async function GET(request: NextRequest) {
  try {
    // 1. Get authenticated user
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Get user's pharmacy_id
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User data not found' },
        { status: 404 }
      )
    }

    // 3. Buscar instanceName da farmácia
    const { data: pharmacyData } = await supabase
      .from('pharmacies')
      .select('whatsapp_instance_name')
      .eq('id', (userData as { pharmacy_id: string }).pharmacy_id)
      .single()

    const instanceName = (pharmacyData as { whatsapp_instance_name: string | null } | null)?.whatsapp_instance_name || undefined

    // 4. Verificar se já está conectado
    const connected = await isConnected(instanceName)
    if (connected) {
      return NextResponse.json({
        status: 'connected',
        connected: true,
        qrCode: null,
        message: 'WhatsApp já está conectado'
      })
    }

    // 5. Verificar estado de conexão da Evolution API
    const connectionState = await getConnectionState(instanceName)

    // Se não conseguiu conectar à Evolution API, retornar erro
    if (!connectionState.success) {
      return NextResponse.json({
        status: 'error',
        connected: false,
        qrCode: null,
        error: connectionState.error || 'Evolution API não está respondendo',
      })
    }

    // Verificar estado atual
    const state = connectionState.data?.instance?.state

    if (state === 'open') {
      return NextResponse.json({
        status: 'connected',
        connected: true,
        qrCode: null,
      })
    }

    // Buscar QR existente SEM regenerar (crítico para evitar loop close→connecting→open→close)
    const qrResult = await fetchQrCode(instanceName)

    // Se instância não existe (404), pedir refresh para recriar
    if (!qrResult.success && qrResult.error === 'INSTANCE_NOT_FOUND') {
      return NextResponse.json({
        status: 'qr_expired',
        connected: false,
        qrCode: null,
        needsRefresh: true,
        message: 'Instância inválida. Clique para reconectar.',
      })
    }

    if (qrResult.success && qrResult.data) {
      // QR Code disponível - retornar imagem base64 diretamente
      return NextResponse.json({
        status: 'qr_ready',
        connected: false,
        qrCode: qrResult.data.base64, // Imagem QR em base64 (escaneável)
      })
    }

    // QR não disponível - pode ter expirado
    if (state === 'close') {
      // QR expirou, cliente precisa chamar /connect novamente
      return NextResponse.json({
        status: 'qr_expired',
        connected: false,
        qrCode: null,
        needsRefresh: true,
        message: 'QR Code expirou. Clique para gerar novo.',
      })
    }

    if (state === 'connecting') {
      return NextResponse.json({
        status: 'initializing',
        connected: false,
        qrCode: null,
        message: 'Gerando QR Code...',
      })
    }

    // Estado desconhecido - ainda aguardando
    return NextResponse.json({
      status: 'initializing',
      connected: false,
      qrCode: null,
      message: 'Aguardando Evolution API...',
    })
  } catch (error) {
    console.error('Error fetching QR code:', error)
    return NextResponse.json({
      status: 'error',
      connected: false,
      qrCode: null,
      error: error instanceof Error ? error.message : 'Erro interno',
    }, { status: 500 })
  }
}
