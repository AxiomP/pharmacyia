/**
 * POST /api/reminders/test
 *
 * Endpoint de teste para criar e enviar um lembrete manualmente
 * Útil para desenvolvimento e testes
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendTextMessageWithRetry, getInstanceNameForPharmacy } from '@/lib/evolution'
import { generateRepurchaseMessage, type ReminderVariables } from '@/lib/reminders/templates'

// Force Node.js runtime
export const runtime = 'nodejs'

interface TestReminderBody {
  customer_id?: string
  phone?: string
  message?: string
  product_name?: string
}

/**
 * Cria e envia um lembrete de teste
 */
export async function POST(request: NextRequest) {
  console.log('[Reminders/Test] ========== TESTE DE LEMBRETE ==========')

  try {
    // Autenticar usuário
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Buscar pharmacy_id do usuário
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    const userRecord = userData as { pharmacy_id: string } | null
    if (userError || !userRecord?.pharmacy_id) {
      return NextResponse.json(
        { error: 'User not associated with a pharmacy' },
        { status: 400 }
      )
    }

    const pharmacyId = userRecord.pharmacy_id
    const body: TestReminderBody = await request.json()

    // Buscar dados da farmácia
    const adminSupabase = createAdminClient()
    const { data: pharmacy, error: pharmacyError } = await adminSupabase
      .from('pharmacies')
      .select('*')
      .eq('id', pharmacyId)
      .single()

    if (pharmacyError || !pharmacy) {
      return NextResponse.json(
        { error: 'Pharmacy not found' },
        { status: 404 }
      )
    }

    if (!pharmacy.whatsapp_connected || !pharmacy.whatsapp_instance_name) {
      return NextResponse.json(
        { error: 'WhatsApp not connected for this pharmacy' },
        { status: 400 }
      )
    }

    // Se forneceu customer_id, buscar dados do cliente
    let customerName = 'Cliente Teste'
    let customerPhone = body.phone

    if (body.customer_id) {
      const { data: customer } = await adminSupabase
        .from('customers')
        .select('nome_completo, whatsapp')
        .eq('id', body.customer_id)
        .eq('pharmacy_id', pharmacyId)
        .single()

      if (customer) {
        customerName = customer.nome_completo
        customerPhone = customer.whatsapp || customerPhone
      }
    }

    if (!customerPhone) {
      return NextResponse.json(
        {
          error: 'Phone number required',
          details: 'Provide either customer_id (with whatsapp) or phone parameter',
        },
        { status: 400 }
      )
    }

    // Gerar mensagem
    const message =
      body.message ||
      generateRepurchaseMessage(
        {
          customer_name: customerName,
          product_name: body.product_name || 'Medicamento de Teste',
          pharmacy_name: pharmacy.nome_fantasia || undefined,
          days_since_purchase: 30,
        },
        'medium'
      )

    console.log(`[Reminders/Test] Sending test message to ${customerPhone}`)
    console.log(`[Reminders/Test] Message: ${message.slice(0, 100)}...`)

    // Enviar mensagem
    const sendResult = await sendTextMessageWithRetry(
      customerPhone,
      message,
      pharmacy.whatsapp_instance_name
    )

    if (sendResult.success) {
      // Registrar no banco como lembrete enviado (apenas se tiver customer_id)
      if (body.customer_id) {
        await adminSupabase.from('scheduled_reminders').insert({
          pharmacy_id: pharmacyId,
          customer_id: body.customer_id,
          product_id: null,
          reminder_type: 'custom',
          message_template: message,
          message_variables: { test: true },
          scheduled_for: new Date().toISOString(),
          scheduled_date: new Date().toISOString().split('T')[0],
          status: 'sent',
          sent_at: new Date().toISOString(),
          whatsapp_message_id: sendResult.data?.key?.id || null,
          metadata: { source: 'test_endpoint' },
        })
      }

      console.log('[Reminders/Test] Test message sent successfully')

      return NextResponse.json({
        success: true,
        message: 'Test reminder sent successfully',
        details: {
          phone: customerPhone,
          messagePreview: message.slice(0, 100) + '...',
          whatsappMessageId: sendResult.data?.key?.id,
        },
      })
    } else {
      console.error('[Reminders/Test] Failed to send:', sendResult.error)

      return NextResponse.json(
        {
          success: false,
          error: 'Failed to send message',
          details: sendResult.error,
        },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('[Reminders/Test] Unexpected error:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

/**
 * GET - Info do endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    endpoint: '/api/reminders/test',
    description: 'Test endpoint to manually send a reminder',
    method: 'POST',
    body: {
      customer_id: '(optional) UUID of customer to send to',
      phone: '(optional) Phone number if not using customer_id',
      message: '(optional) Custom message, otherwise uses default template',
      product_name: '(optional) Product name for template',
    },
    example: {
      phone: '5511999999999',
      product_name: 'Losartana 50mg',
    },
  })
}
