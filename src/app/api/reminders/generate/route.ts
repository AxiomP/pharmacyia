/**
 * POST /api/reminders/generate
 *
 * Gera novos lembretes de recompra baseado no histórico de compras
 * Este endpoint é chamado via cron job (Vercel Cron)
 */

import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  getCustomersNeedingReminder,
  hasExistingReminder,
  getActivePharmacies,
  type CustomerRepurchaseData,
} from '@/lib/reminders/calculate-repurchase'
import { getTemplate, type UrgencyLevel } from '@/lib/reminders/templates'

// Force Node.js runtime
export const runtime = 'nodejs'

// Configurações
const MAX_REMINDERS_PER_PHARMACY = 100 // Limite por farmácia para evitar spam

/**
 * Gera lembretes para todas as farmácias ativas
 */
export async function POST(request: NextRequest) {
  console.log('[Reminders/Generate] ========== INICIANDO GERAÇÃO ==========')
  console.log('[Reminders/Generate] Timestamp:', new Date().toISOString())

  // Verificar token de autorização (para cron jobs)
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  // Em produção, verificar token
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    console.log('[Reminders/Generate] Unauthorized - invalid cron secret')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()

  try {
    // Buscar todas as farmácias ativas com WhatsApp conectado
    const pharmacies = await getActivePharmacies()

    if (pharmacies.length === 0) {
      console.log('[Reminders/Generate] No active pharmacies with WhatsApp')
      return NextResponse.json({
        success: true,
        pharmaciesProcessed: 0,
        remindersCreated: 0,
        message: 'No active pharmacies',
      })
    }

    console.log(`[Reminders/Generate] Processing ${pharmacies.length} pharmacies`)

    const results = {
      pharmaciesProcessed: 0,
      remindersCreated: 0,
      remindersSkipped: 0,
      errors: [] as Array<{ pharmacyId: string; error: string }>,
    }

    // Processar cada farmácia
    for (const pharmacy of pharmacies) {
      results.pharmaciesProcessed++
      console.log(
        `[Reminders/Generate] Processing pharmacy: ${pharmacy.nome_fantasia || pharmacy.id}`
      )

      try {
        // Buscar clientes que precisam de lembrete
        const customers = await getCustomersNeedingReminder(pharmacy.id, {
          includeOverdue: true,
          maxDaysOverdue: 30,
        })

        if (customers.length === 0) {
          console.log(
            `[Reminders/Generate] No customers need reminder for pharmacy ${pharmacy.id}`
          )
          continue
        }

        console.log(
          `[Reminders/Generate] Found ${customers.length} customers needing reminder`
        )

        // Limitar quantidade de lembretes por farmácia
        const customersToProcess = customers.slice(0, MAX_REMINDERS_PER_PHARMACY)

        // Criar lembretes para cada cliente
        for (const customer of customersToProcess) {
          try {
            // Verificar se já existe lembrete pendente
            const exists = await hasExistingReminder(
              pharmacy.id,
              customer.customerId,
              customer.productId
            )

            if (exists) {
              console.log(
                `[Reminders/Generate] Skipping - reminder already exists for customer ${customer.customerId} product ${customer.productId}`
              )
              results.remindersSkipped++
              continue
            }

            // Criar lembrete
            await createReminder(supabase, pharmacy.id, customer)
            results.remindersCreated++
          } catch (error) {
            console.error(
              `[Reminders/Generate] Error creating reminder for customer ${customer.customerId}:`,
              error
            )
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        console.error(
          `[Reminders/Generate] Error processing pharmacy ${pharmacy.id}:`,
          errorMessage
        )
        results.errors.push({ pharmacyId: pharmacy.id, error: errorMessage })
      }
    }

    console.log('[Reminders/Generate] ========== GERAÇÃO FINALIZADA ==========')
    console.log(`[Reminders/Generate] Results: ${JSON.stringify(results)}`)

    return NextResponse.json({
      success: true,
      ...results,
    })
  } catch (error) {
    console.error('[Reminders/Generate] Unexpected error:', error)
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
 * Cria um lembrete no banco de dados
 */
async function createReminder(
  supabase: ReturnType<typeof createAdminClient>,
  pharmacyId: string,
  customer: CustomerRepurchaseData
) {
  // Calcular data de agendamento (agora ou próximos minutos para teste)
  // Em produção, poderia ser configurável por horário comercial
  const scheduledFor = calculateScheduledTime(customer.urgency)

  // Obter template baseado na urgência
  const template = getTemplate('repurchase', customer.urgency)

  // Preparar variáveis para o template
  const messageVariables = {
    customer_name: customer.customerName,
    product_name: customer.productName,
    days_since_purchase: customer.daysSinceLastPurchase,
    expected_days: customer.expectedRepurchaseDays,
  }

  // Metadata adicional para tracking
  const metadata = {
    urgency: customer.urgency,
    days_since_purchase: customer.daysSinceLastPurchase,
    expected_repurchase_days: customer.expectedRepurchaseDays,
    last_purchase_date: customer.lastPurchaseDate.toISOString(),
    generated_at: new Date().toISOString(),
  }

  const { error } = await supabase.from('scheduled_reminders').insert({
    pharmacy_id: pharmacyId,
    customer_id: customer.customerId,
    product_id: customer.productId,
    reminder_type: 'repurchase',
    message_template: template,
    message_variables: messageVariables,
    scheduled_for: scheduledFor.toISOString(),
    scheduled_date: scheduledFor.toISOString().split('T')[0],
    status: 'pending',
    metadata,
  })

  if (error) {
    // Se for erro de constraint unique, não é crítico
    if (error.code === '23505') {
      console.log(
        `[Reminders/Generate] Reminder already exists (constraint), skipping`
      )
      return
    }
    throw error
  }

  console.log(
    `[Reminders/Generate] Created reminder for customer ${customer.customerId}, product ${customer.productId}, scheduled for ${scheduledFor.toISOString()}`
  )
}

/**
 * Calcula a data/hora para agendamento do lembrete
 * Prioriza horários comerciais (9h-18h)
 */
function calculateScheduledTime(urgency: UrgencyLevel): Date {
  const now = new Date()
  const scheduled = new Date(now)

  // Para urgência alta, enviar imediatamente (ou próximo horário comercial)
  if (urgency === 'high') {
    const hour = now.getHours()
    if (hour >= 9 && hour < 18) {
      // Dentro do horário comercial - enviar agora
      return scheduled
    } else if (hour < 9) {
      // Antes das 9h - agendar para 9h
      scheduled.setHours(9, 0, 0, 0)
    } else {
      // Após 18h - agendar para 9h do próximo dia
      scheduled.setDate(scheduled.getDate() + 1)
      scheduled.setHours(9, 0, 0, 0)
    }
  }
  // Para urgência média, enviar em até 1 hora
  else if (urgency === 'medium') {
    const hour = now.getHours()
    if (hour >= 9 && hour < 17) {
      // Dentro do horário comercial - enviar em 1 hora
      scheduled.setHours(scheduled.getHours() + 1)
    } else if (hour < 9) {
      // Antes das 9h - agendar para 10h
      scheduled.setHours(10, 0, 0, 0)
    } else {
      // Após 17h - agendar para 10h do próximo dia
      scheduled.setDate(scheduled.getDate() + 1)
      scheduled.setHours(10, 0, 0, 0)
    }
  }
  // Para urgência baixa, enviar no próximo dia útil
  else {
    scheduled.setDate(scheduled.getDate() + 1)
    scheduled.setHours(14, 0, 0, 0) // 14h - horário de menor movimento
  }

  return scheduled
}

/**
 * GET - Status do endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    endpoint: '/api/reminders/generate',
    description: 'Generates new repurchase reminders based on customer purchase history',
    method: 'POST',
    timestamp: new Date().toISOString(),
  })
}
