import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { upsertConversationDB, addMessageDB } from '@/lib/whatsapp/db'
import { getPharmacyIdForInstance } from '@/lib/evolution'

export const runtime = 'nodejs'

/**
 * POST /api/whatsapp/test-webhook
 * Endpoint temporário para testar o fluxo do webhook manualmente
 * Permite isolar problemas entre Evolution API <-> Webhook <-> Supabase
 */
export async function POST(request: NextRequest) {
  console.log('[Test Webhook] ========== INICIANDO TESTE ==========')
  console.log('[Test Webhook] Timestamp:', new Date().toISOString())

  try {
    const body = await request.json()
    console.log('[Test Webhook] Body recebido:', JSON.stringify(body, null, 2))

    const { pharmacyId, instanceName, phoneNumber, message } = body

    // Modo 1: Teste direto com pharmacyId
    if (pharmacyId && phoneNumber && message) {
      console.log('[Test Webhook] Modo 1: Teste direto com pharmacyId')
      return await testDirectDB(pharmacyId, phoneNumber, message)
    }

    // Modo 2: Teste via instanceName (simula webhook real)
    if (instanceName && phoneNumber && message) {
      console.log('[Test Webhook] Modo 2: Teste via instanceName')
      return await testViaInstance(instanceName, phoneNumber, message)
    }

    return NextResponse.json({
      error: 'Parâmetros inválidos',
      usage: {
        modo1: 'pharmacyId, phoneNumber, message - Teste direto no banco',
        modo2: 'instanceName, phoneNumber, message - Simula fluxo completo do webhook',
      },
      exemplo1: {
        pharmacyId: 'SEU_PHARMACY_ID',
        phoneNumber: '5511999999999',
        message: 'Teste manual',
      },
      exemplo2: {
        instanceName: 'pharmacy-abc12345',
        phoneNumber: '5511999999999',
        message: 'Teste via instância',
      },
    }, { status: 400 })
  } catch (error) {
    console.error('[Test Webhook] ========== ERRO ==========')
    console.error('[Test Webhook] Erro:', error)
    return NextResponse.json({
      error: 'Erro no teste',
      details: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    }, { status: 500 })
  }
}

/**
 * Modo 1: Teste direto no banco de dados
 * Bypassa o mapeamento de instância para isolar problemas de DB
 */
async function testDirectDB(pharmacyId: string, phoneNumber: string, message: string) {
  console.log('[Test Direct] Verificando pharmacy_id no banco...')

  const supabase = createAdminClient()

  // Verificar se pharmacy existe
  const { data: pharmacy, error: pharmacyError } = await supabase
    .from('pharmacies')
    .select('id, nome_fantasia, whatsapp_instance_name')
    .eq('id', pharmacyId)
    .single()

  if (pharmacyError || !pharmacy) {
    console.error('[Test Direct] Pharmacy não encontrada:', pharmacyError)
    return NextResponse.json({
      error: 'Pharmacy não encontrada',
      pharmacyId,
      details: pharmacyError?.message,
    }, { status: 404 })
  }

  console.log('[Test Direct] Pharmacy encontrada:', pharmacy)

  // Criar conversa
  console.log('[Test Direct] Criando conversa...')
  const conversation = await upsertConversationDB({
    pharmacy_id: pharmacyId,
    phone_number: phoneNumber,
    customer_name: 'Teste Manual',
    last_message: message,
    last_message_at: new Date().toISOString(),
    unread_count: 0,
  })
  console.log('[Test Direct] Conversa criada:', conversation)

  // Criar mensagem
  console.log('[Test Direct] Criando mensagem...')
  const msg = await addMessageDB({
    pharmacy_id: pharmacyId,
    conversation_id: conversation.id,
    sender: phoneNumber,
    content: message,
    message_type: 'text',
    direction: 'incoming',
    whatsapp_message_id: `test-${Date.now()}`,
    sent_at: new Date().toISOString(),
  })
  console.log('[Test Direct] Mensagem criada:', msg)

  return NextResponse.json({
    success: true,
    mode: 'direct',
    pharmacy,
    conversation,
    message: msg,
    nextSteps: [
      'Verifique se a conversa aparece na interface',
      'Se aparecer, o problema está no mapeamento instance -> pharmacy',
      'Se NÃO aparecer, o problema está no frontend (GET /api/whatsapp/conversations)',
    ],
  })
}

/**
 * Modo 2: Teste via instanceName (simula webhook completo)
 * Testa o mapeamento instance -> pharmacy igual ao webhook real
 */
async function testViaInstance(instanceName: string, phoneNumber: string, message: string) {
  console.log('[Test Instance] Buscando pharmacy via instanceName...')

  // Usar a mesma função do webhook real
  const pharmacyId = await getPharmacyIdForInstance(instanceName)

  if (!pharmacyId) {
    console.error('[Test Instance] Nenhuma pharmacy encontrada para instância:', instanceName)

    // Listar todas as instâncias para debug
    const supabase = createAdminClient()
    const { data: allPharmacies } = await supabase
      .from('pharmacies')
      .select('id, nome_fantasia, whatsapp_instance_name')

    return NextResponse.json({
      error: 'Nenhuma pharmacy encontrada para esta instância',
      instanceName,
      pharmaciesExistentes: allPharmacies,
      dica: 'Verifique se o whatsapp_instance_name está igual no banco',
    }, { status: 404 })
  }

  console.log('[Test Instance] Pharmacy ID encontrada:', pharmacyId)

  // Continuar com teste direto
  return testDirectDB(pharmacyId, phoneNumber, message)
}

/**
 * GET /api/whatsapp/test-webhook
 * Retorna instruções de uso e status
 */
export async function GET() {
  console.log('[Test Webhook] GET - Listando pharmacies para debug')

  const supabase = createAdminClient()

  // Listar todas as pharmacies com seus instance names
  const { data: pharmacies, error } = await supabase
    .from('pharmacies')
    .select('id, nome_fantasia, whatsapp_instance_name, whatsapp_connected, whatsapp_phone')

  // Listar conversas existentes
  const { data: conversations } = await supabase
    .from('conversations')
    .select('id, pharmacy_id, phone_number, customer_name, last_message')
    .limit(10)

  // Listar mensagens recentes
  const { data: messages } = await supabase
    .from('messages')
    .select('id, pharmacy_id, conversation_id, sender, content, direction')
    .order('created_at', { ascending: false })
    .limit(10)

  return NextResponse.json({
    status: 'ok',
    message: 'Endpoint de teste do webhook',
    timestamp: new Date().toISOString(),
    debug: {
      pharmacies: pharmacies || [],
      conversations: conversations || [],
      recentMessages: messages || [],
      error: error?.message,
    },
    usage: {
      POST: {
        modo1: {
          description: 'Teste direto no banco (bypassa instance mapping)',
          body: { pharmacyId: 'UUID', phoneNumber: '5511999999999', message: 'Texto' },
        },
        modo2: {
          description: 'Simula fluxo completo (como o webhook real)',
          body: { instanceName: 'pharmacy-abc12345', phoneNumber: '5511999999999', message: 'Texto' },
        },
      },
    },
  })
}
