/**
 * POST /api/reminders/process
 *
 * Processa lembretes pendentes e envia via WhatsApp
 * Este endpoint é chamado via cron job (Vercel Cron)
 */

import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendTextMessageWithRetry } from '@/lib/evolution'
import {
  appendRepurchaseOptions,
  interpolateTemplate,
  type ReminderVariables,
} from '@/lib/reminders/templates'

// Force Node.js runtime
export const runtime = 'nodejs'

// Limite de lembretes por execução (para evitar timeout)
const MAX_REMINDERS_PER_RUN = 50

// Delay entre envios para não sobrecarregar a Evolution API (ms)
const DELAY_BETWEEN_SENDS = 2000

interface PendingReminder {
  id: string
  pharmacy_id: string
  customer_id: string
  product_id: string | null
  message_template: string
  message_variables: Record<string, unknown> | null
  customers: {
    nome_completo: string
    whatsapp: string | null
  } | null
  products: {
    descricao: string
  } | null
  pharmacies: {
    nome_fantasia: string | null
    whatsapp_instance_name: string | null
  } | null
}

async function fetchAssistantName(
  supabase: ReturnType<typeof createAdminClient>,
  pharmacyId: string
): Promise<string> {
  const { data } = await supabase
    .from('chatbot_configs')
    .select('assistant_name')
    .eq('pharmacy_id', pharmacyId)
    .single()
  return data?.assistant_name || 'Fabi'
}

/**
 * Processa lembretes pendentes
 */
export async function POST(request: NextRequest) {
  console.log('[Reminders/Process] ========== INICIANDO PROCESSAMENTO ==========')
  console.log('[Reminders/Process] Timestamp:', new Date().toISOString())

  // Verificar token de autorização (para cron jobs)
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  // Em produção, verificar token
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    console.log('[Reminders/Process] Unauthorized - invalid cron secret')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()
  const now = new Date().toISOString()

  try {
    // Buscar lembretes pendentes que devem ser processados
    const { data: reminders, error: fetchError } = await supabase
      .from('scheduled_reminders')
      .select(`
        id,
        pharmacy_id,
        customer_id,
        product_id,
        message_template,
        message_variables,
        customers (
          nome_completo,
          whatsapp
        ),
        products (
          descricao
        ),
        pharmacies (
          nome_fantasia,
          whatsapp_instance_name
        )
      `)
      .eq('status', 'pending')
      .lte('scheduled_for', now)
      .order('scheduled_for', { ascending: true })
      .limit(MAX_REMINDERS_PER_RUN)

    if (fetchError) {
      console.error('[Reminders/Process] Error fetching reminders:', fetchError)
      return NextResponse.json(
        { error: 'Failed to fetch reminders' },
        { status: 500 }
      )
    }

    if (!reminders || reminders.length === 0) {
      console.log('[Reminders/Process] No pending reminders to process')
      return NextResponse.json({
        success: true,
        processed: 0,
        message: 'No pending reminders',
      })
    }

    console.log(`[Reminders/Process] Found ${reminders.length} reminders to process`)

    const results = {
      processed: 0,
      sent: 0,
      failed: 0,
      errors: [] as Array<{ id: string; error: string }>,
    }

    // Processar cada lembrete
    for (const reminder of reminders as unknown as PendingReminder[]) {
      results.processed++

      try {
        // Validar dados necessários
        const customer = reminder.customers
        const product = reminder.products
        const pharmacy = reminder.pharmacies

        if (!customer?.whatsapp) {
          throw new Error('Customer has no WhatsApp number')
        }

        if (!pharmacy?.whatsapp_instance_name) {
          throw new Error('Pharmacy has no WhatsApp instance')
        }

        // Buscar nome da assistente configurado
        const assistantName = await fetchAssistantName(supabase, reminder.pharmacy_id)

        // Montar variáveis para o template
        const variables: ReminderVariables = {
          customer_name: customer.nome_completo,
          product_name: product?.descricao,
          pharmacy_name: pharmacy.nome_fantasia || undefined,
          assistant_name: assistantName,
          ...(reminder.message_variables as Record<string, unknown> || {}),
        }

        // Interpolar template com variáveis
        const message = interpolateTemplate(reminder.message_template, variables)

        console.log(
          `[Reminders/Process] Sending reminder ${reminder.id} to ${customer.whatsapp}`
        )

        // Evolution API v2 nao suporta mais botoes nativos: enviamos texto
        // formatado com as opcoes numeradas. O cliente pode responder com
        // "1"/"2"/"sim"/"nao" e o webhook reconhece como clique.
        const messageWithOptions = appendRepurchaseOptions(message)
        const sendResult = await sendTextMessageWithRetry(
          customer.whatsapp,
          messageWithOptions,
          pharmacy.whatsapp_instance_name
        )

        if (sendResult.success) {
          // Atualizar status para 'sent'
          await supabase
            .from('scheduled_reminders')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString(),
              whatsapp_message_id: sendResult.data?.key?.id || null,
            })
            .eq('id', reminder.id)

          results.sent++
          console.log(`[Reminders/Process] Reminder ${reminder.id} sent successfully`)
        } else {
          throw new Error(sendResult.error || 'Failed to send message')
        }

        // Delay entre envios
        if (results.processed < reminders.length) {
          await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_SENDS))
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        console.error(`[Reminders/Process] Failed to process reminder ${reminder.id}:`, errorMessage)

        // Atualizar status para 'failed'
        await supabase
          .from('scheduled_reminders')
          .update({
            status: 'failed',
            error_message: errorMessage,
          })
          .eq('id', reminder.id)

        results.failed++
        results.errors.push({ id: reminder.id, error: errorMessage })
      }
    }

    console.log('[Reminders/Process] ========== PROCESSAMENTO FINALIZADO ==========')
    console.log(`[Reminders/Process] Results: ${JSON.stringify(results)}`)

    return NextResponse.json({
      success: true,
      ...results,
    })
  } catch (error) {
    console.error('[Reminders/Process] Unexpected error:', error)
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
 * GET - Status do endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    endpoint: '/api/reminders/process',
    description: 'Processes pending scheduled reminders and sends via WhatsApp',
    method: 'POST',
    timestamp: new Date().toISOString(),
  })
}
