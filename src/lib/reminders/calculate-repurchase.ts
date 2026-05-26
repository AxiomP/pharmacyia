/**
 * Cálculo de Datas de Recompra para Medicamentos de Uso Contínuo
 */

import { createAdminClient } from '@/lib/supabase/admin'
import type { UrgencyLevel } from './templates'

export interface CustomerRepurchaseData {
  customerId: string
  customerName: string
  customerWhatsapp: string | null
  productId: string
  productName: string
  productCategory: string | null
  lastPurchaseDate: Date
  daysSinceLastPurchase: number
  expectedRepurchaseDays: number
  suggestedReminderDate: Date
  urgency: UrgencyLevel
}

interface SaleWithItems {
  id: string
  customer_id: string
  data_venda: string
  customers: {
    id: string
    nome_completo: string
    whatsapp: string | null
    whatsapp_opt_in: boolean
  } | null
  sale_items: Array<{
    product_id: string | null
    quantidade: number
    products: {
      id: string
      descricao: string
      categoria: string | null
      uso_continuo: boolean
      quantidade_comprimidos: number | null
    } | null
  }>
}

/**
 * Intervalos padrão de recompra por categoria (em dias)
 */
const DEFAULT_REPURCHASE_INTERVALS: Record<string, number> = {
  rx: 30, // Receituário - geralmente mensal
  gx: 30, // Genéricos - geralmente mensal
  hb: 60, // Higiene e beleza - bimestral
  vitaminas: 30, // Vitaminas - mensal
  suplementos: 30, // Suplementos - mensal
  default: 30, // Padrão para uso contínuo
}

/**
 * Margem antes do fim do estoque para enviar o lembrete (15%).
 * Ex: 30 comprimidos -> lembrete no dia round(30 * 0.85) = 26.
 */
const REPURCHASE_REMINDER_RATIO = 0.85

/**
 * Calcula o intervalo esperado de recompra baseado na categoria e histórico
 */
function getExpectedRepurchaseInterval(
  category: string | null,
  purchaseHistory?: Date[]
): number {
  // Se tem histórico suficiente, calcular média
  if (purchaseHistory && purchaseHistory.length >= 2) {
    const sortedDates = purchaseHistory.sort((a, b) => a.getTime() - b.getTime())
    const intervals: number[] = []

    for (let i = 1; i < sortedDates.length; i++) {
      const diff = sortedDates[i].getTime() - sortedDates[i - 1].getTime()
      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      intervals.push(days)
    }

    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length
    return Math.round(avgInterval)
  }

  // Senão, usar intervalo padrão da categoria
  const normalizedCategory = category?.toLowerCase() || 'default'
  return DEFAULT_REPURCHASE_INTERVALS[normalizedCategory] || DEFAULT_REPURCHASE_INTERVALS.default
}

/**
 * Calcula quantos dias após a compra o lembrete deve ser enviado,
 * priorizando a quantidade de comprimidos/cápsulas do produto (assume 1/dia).
 *
 * Retorna também o intervalo total esperado (duração do estoque), usado
 * para cálculo de urgência e para mensagens ao cliente.
 */
function calculateReminderOffset(
  pillsPerBox: number | null,
  categoryFallback: number
): { reminderOffsetDays: number; expectedIntervalDays: number } {
  if (pillsPerBox && pillsPerBox > 0) {
    return {
      reminderOffsetDays: Math.max(1, Math.round(pillsPerBox * REPURCHASE_REMINDER_RATIO)),
      expectedIntervalDays: pillsPerBox,
    }
  }

  // Fallback: intervalo por categoria/histórico menos margem fixa de 15%.
  const offset = Math.max(1, Math.round(categoryFallback * REPURCHASE_REMINDER_RATIO))
  return { reminderOffsetDays: offset, expectedIntervalDays: categoryFallback }
}

/**
 * Determina a urgência do lembrete baseado em quantos dias se passaram
 */
function calculateUrgency(
  daysSinceLastPurchase: number,
  expectedInterval: number
): UrgencyLevel {
  const ratio = daysSinceLastPurchase / expectedInterval

  if (ratio >= 1.2) {
    return 'high' // Já passou 20% do tempo esperado
  } else if (ratio >= 1.0) {
    return 'medium' // Está no momento certo
  } else {
    return 'low' // Ainda não chegou no momento
  }
}

/**
 * Calcula a data sugerida para envio do lembrete a partir do offset
 * (dias desde a última compra até o disparo do lembrete).
 */
function calculateReminderDate(lastPurchase: Date, reminderOffsetDays: number): Date {
  const reminderDate = new Date(lastPurchase)
  reminderDate.setDate(reminderDate.getDate() + reminderOffsetDays)
  return reminderDate
}

/**
 * Busca clientes com compras de produtos de uso contínuo que precisam de lembrete
 */
export async function getCustomersNeedingReminder(
  pharmacyId: string,
  options: {
    includeOverdue?: boolean
    maxDaysOverdue?: number
  } = {}
): Promise<CustomerRepurchaseData[]> {
  const {
    includeOverdue = true,
    maxDaysOverdue = 30,
  } = options

  const supabase = createAdminClient()
  const now = new Date()

  // Buscar vendas de produtos com uso_continuo = true
  const { data: salesData, error } = await supabase
    .from('sales')
    .select(`
      id,
      customer_id,
      data_venda,
      customers!inner (
        id,
        nome_completo,
        whatsapp,
        whatsapp_opt_in
      ),
      sale_items!inner (
        product_id,
        quantidade,
        products!inner (
          id,
          descricao,
          categoria,
          uso_continuo,
          quantidade_comprimidos
        )
      )
    `)
    .eq('pharmacy_id', pharmacyId)
    .eq('sale_items.products.uso_continuo', true)
    .not('customers.whatsapp', 'is', null)
    .eq('customers.whatsapp_opt_in', true)
    .order('data_venda', { ascending: false })

  if (error) {
    console.error('[Reminders] Error fetching sales:', error)
    return []
  }

  if (!salesData || salesData.length === 0) {
    console.log('[Reminders] No sales with continuous use products found')
    return []
  }

  // Agrupar por cliente + produto e pegar a última compra
  const customerProductMap = new Map<string, {
    customer: NonNullable<SaleWithItems['customers']>
    product: NonNullable<SaleWithItems['sale_items'][0]['products']>
    lastPurchase: Date
    purchaseHistory: Date[]
  }>()

  for (const sale of salesData as unknown as SaleWithItems[]) {
    const customer = sale.customers
    if (!customer) continue

    for (const item of sale.sale_items) {
      const product = item.products
      if (!product || !product.uso_continuo) continue

      const key = `${customer.id}_${product.id}`
      const purchaseDate = new Date(sale.data_venda)

      if (!customerProductMap.has(key)) {
        customerProductMap.set(key, {
          customer,
          product,
          lastPurchase: purchaseDate,
          purchaseHistory: [purchaseDate],
        })
      } else {
        const existing = customerProductMap.get(key)!
        existing.purchaseHistory.push(purchaseDate)
        if (purchaseDate > existing.lastPurchase) {
          existing.lastPurchase = purchaseDate
        }
      }
    }
  }

  // Calcular para cada par cliente-produto se precisa de lembrete
  const results: CustomerRepurchaseData[] = []

  for (const [, data] of customerProductMap) {
    const categoryFallback = getExpectedRepurchaseInterval(
      data.product.categoria,
      data.purchaseHistory
    )

    const { reminderOffsetDays, expectedIntervalDays } = calculateReminderOffset(
      data.product.quantidade_comprimidos,
      categoryFallback
    )

    const daysSinceLastPurchase = Math.floor(
      (now.getTime() - data.lastPurchase.getTime()) / (1000 * 60 * 60 * 24)
    )

    const suggestedReminderDate = calculateReminderDate(
      data.lastPurchase,
      reminderOffsetDays
    )

    const urgency = calculateUrgency(daysSinceLastPurchase, expectedIntervalDays)

    // Verificar se é hora de enviar o lembrete
    const shouldRemind =
      suggestedReminderDate <= now && // Já chegou na data de lembrar
      (includeOverdue || daysSinceLastPurchase <= expectedIntervalDays + maxDaysOverdue)

    if (shouldRemind) {
      results.push({
        customerId: data.customer.id,
        customerName: data.customer.nome_completo,
        customerWhatsapp: data.customer.whatsapp,
        productId: data.product.id,
        productName: data.product.descricao,
        productCategory: data.product.categoria,
        lastPurchaseDate: data.lastPurchase,
        daysSinceLastPurchase,
        expectedRepurchaseDays: expectedIntervalDays,
        suggestedReminderDate,
        urgency,
      })
    }
  }

  // Ordenar por urgência (high > medium > low)
  const urgencyOrder = { high: 3, medium: 2, low: 1 }
  results.sort((a, b) => {
    if (urgencyOrder[a.urgency] !== urgencyOrder[b.urgency]) {
      return urgencyOrder[b.urgency] - urgencyOrder[a.urgency]
    }
    return b.daysSinceLastPurchase - a.daysSinceLastPurchase
  })

  console.log(`[Reminders] Found ${results.length} customers needing reminder`)
  return results
}

/**
 * Verifica se já existe um lembrete pendente para este cliente/produto
 */
export async function hasExistingReminder(
  pharmacyId: string,
  customerId: string,
  productId: string
): Promise<boolean> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('scheduled_reminders')
    .select('id')
    .eq('pharmacy_id', pharmacyId)
    .eq('customer_id', customerId)
    .eq('product_id', productId)
    .eq('status', 'pending')
    .limit(1)

  if (error) {
    console.error('[Reminders] Error checking existing reminder:', error)
    return false
  }

  return data !== null && data.length > 0
}

/**
 * Busca todas as farmácias ativas com WhatsApp conectado
 */
export async function getActivePharmacies(): Promise<Array<{
  id: string
  nome_fantasia: string | null
  whatsapp_instance_name: string | null
}>> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('pharmacies')
    .select('id, nome_fantasia, whatsapp_instance_name')
    .eq('whatsapp_connected', true)
    .is('deleted_at', null)

  if (error) {
    console.error('[Reminders] Error fetching pharmacies:', error)
    return []
  }

  return data || []
}
