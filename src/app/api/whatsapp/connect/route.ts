import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOrCreateInstanceWithQR, isConnected, setWebhook, generateInstanceName, disconnectInstance } from '@/lib/evolution'

// Force Node.js runtime
export const runtime = 'nodejs'

// POST - Iniciar conexão WhatsApp via Evolution API
export async function POST(request: NextRequest) {
  console.log('[API] POST /api/whatsapp/connect - Requisição recebida')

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
      console.error('[API] Usuário não encontrado no banco de dados')
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    console.log(`[API] Usuário autenticado. Pharmacy ID: ${pharmacyId}`)

    // Get or generate instance name for this pharmacy
    const { data: pharmacy } = await supabase
      .from('pharmacies')
      .select('whatsapp_instance_name')
      .eq('id', pharmacyId)
      .single()

    const typedPharmacy = pharmacy as { whatsapp_instance_name: string | null } | null
    let instanceName = typedPharmacy?.whatsapp_instance_name

    if (!instanceName) {
      // Generate unique instance name
      instanceName = generateInstanceName(pharmacyId)

      // Save to database using admin client to bypass RLS
      const adminClient = createAdminClient()
      const { error: updateError } = await adminClient
        .from('pharmacies')
        .update({ whatsapp_instance_name: instanceName })
        .eq('id', pharmacyId)

      if (updateError) {
        console.error('[API] Error saving instance name:', updateError)
        return NextResponse.json(
          { error: 'Failed to configure WhatsApp instance' },
          { status: 500 }
        )
      }

      console.log(`[API] Generated instance name: ${instanceName}`)
    }

    // Verificar se já está conectado
    const connected = await isConnected(instanceName)
    if (connected) {
      console.log(`[API] WhatsApp já está conectado para instance ${instanceName}`)

      // Reconfigurar webhook mesmo já conectado (importante após restart do servidor)
      const baseUrl = process.env.EVOLUTION_WEBHOOK_URL ||
                      process.env.NEXT_PUBLIC_APP_URL ||
                      'https://pharmacyia.com.br'
      const webhookUrl = `${baseUrl}/api/whatsapp/webhook`
      console.log(`[API] Reconfigurando webhook para instância já conectada: ${webhookUrl}`)
      const webhookResult = await setWebhook(webhookUrl, instanceName)
      if (!webhookResult.success) {
        console.warn(`[API] Aviso: Falha ao reconfigurar webhook: ${webhookResult.error}`)
      }

      return NextResponse.json({
        success: true,
        alreadyConnected: true,
        message: 'WhatsApp já está conectado.',
      })
    }

    console.log(`[API] Iniciando conexão com Evolution API para instance ${instanceName}...`)

    // Limpar sessão anterior antes de conectar (evita sessões stale)
    console.log(`[API] Limpando sessão anterior para ${instanceName}...`)
    await disconnectInstance(instanceName)

    // Obter ou criar instância com QR Code
    const result = await getOrCreateInstanceWithQR(instanceName)

    // Configurar webhook para receber eventos da Evolution API
    // Usa EVOLUTION_WEBHOOK_URL para Docker (host.docker.internal) ou produção
    const baseUrl = process.env.EVOLUTION_WEBHOOK_URL ||
                    process.env.NEXT_PUBLIC_APP_URL ||
                    'https://pharmacyia.com.br'
    const webhookUrl = `${baseUrl}/api/whatsapp/webhook`
    console.log(`[API] Configurando webhook: ${webhookUrl}`)
    const webhookResult = await setWebhook(webhookUrl, instanceName)
    if (!webhookResult.success) {
      console.warn(`[API] Aviso: Falha ao configurar webhook: ${webhookResult.error}`)
    }

    if (!result.success) {
      console.error(`[API] Erro ao conectar:`, result.error)
      return NextResponse.json({
        success: false,
        error: result.error || 'Erro ao iniciar conexão WhatsApp',
      }, { status: 500 })
    }

    // Se já conectado (sem QR)
    if (!result.data) {
      return NextResponse.json({
        success: true,
        alreadyConnected: true,
        message: 'WhatsApp já está conectado.',
      })
    }

    console.log(`[API] QR Code obtido com sucesso`)

    return NextResponse.json({
      success: true,
      message: 'QR Code gerado. Escaneie em 20 segundos.',
      hasQRCode: true,
      qrCode: result.data?.base64 || null,
      qrGeneratedAt: Date.now(),
      qrExpiresIn: 20000, // 20 segundos
    })
  } catch (error) {
    console.error('[API] Erro crítico:', error)
    return NextResponse.json({
      error: 'Erro ao inicializar WhatsApp',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}
