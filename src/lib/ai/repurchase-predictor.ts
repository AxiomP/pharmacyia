import { createAdminClient } from '@/lib/supabase/admin'

export interface RepurchasePrediction {
  customerId: string
  customerName: string
  customerPhone?: string
  productId: string
  productName: string
  lastPurchaseDate: string
  daysSinceLastPurchase: number
  expectedRepurchaseDays: number
  shouldContactNow: boolean
  urgency: 'low' | 'medium' | 'high'
}

interface CustomerPurchaseHistory {
  customerId: string
  customerName: string
  customerPhone?: string
  productId: string
  productName: string
  purchases: Array<{
    date: string
    quantidade: number
  }>
}

/**
 * Calcula o intervalo médio entre compras de um produto
 */
function calculateAverageRepurchaseInterval(
  purchases: Array<{ date: string }>
): number | null {
  if (purchases.length < 2) {
    return null // Precisa de pelo menos 2 compras para calcular intervalo
  }

  const sortedPurchases = purchases
    .map((p) => new Date(p.date).getTime())
    .sort((a, b) => a - b)

  const intervals: number[] = []

  for (let i = 1; i < sortedPurchases.length; i++) {
    const intervalMs = sortedPurchases[i] - sortedPurchases[i - 1]
    const intervalDays = intervalMs / (1000 * 60 * 60 * 24)
    intervals.push(intervalDays)
  }

  // Calcula média dos intervalos
  const averageInterval =
    intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length

  return Math.round(averageInterval)
}

/**
 * Determina o intervalo padrão baseado no tipo de produto
 * v1: Lógica simples baseada em categorias
 */
function getDefaultRepurchaseInterval(productCategory?: string): number {
  // Intervalos padrão em dias
  const defaultIntervals: Record<string, number> = {
    rx: 30, // Medicamentos de receita - geralmente mensais
    gx: 30, // Genéricos - geralmente mensais
    hb: 60, // Higiene e beleza - bimestral
    vitamins: 30, // Vitaminas - mensais
    chronic: 30, // Doenças crônicas - mensais
  }

  return defaultIntervals[productCategory?.toLowerCase() || ''] || 45 // Default: 45 dias
}

/**
 * Determina a urgência do contato baseado em quantos dias se passaram
 */
function calculateUrgency(
  daysSinceLastPurchase: number,
  expectedInterval: number
): 'low' | 'medium' | 'high' {
  const ratio = daysSinceLastPurchase / expectedInterval

  if (ratio >= 1.2) {
    return 'high' // Já passou 20% do tempo esperado
  } else if (ratio >= 1.0) {
    return 'medium' // Está no momento certo
  } else if (ratio >= 0.9) {
    return 'low' // Está próximo
  }

  return 'low'
}

/**
 * Busca clientes que compraram produtos de uso contínuo
 */
async function getCustomersWithContinuousUseProducts(
  pharmacyId: string
): Promise<CustomerPurchaseHistory[]> {
  const supabase = createAdminClient()

  // Busca vendas de produtos marcados como uso contínuo
  const { data: salesData, error } = await supabase
    .from('sales')
    .select(
      `
      id,
      customer_id,
      created_at,
      customers!inner (
        id,
        nome_completo,
        whatsapp
      ),
      sale_items!inner (
        product_id,
        quantidade,
        products!inner (
          id,
          descricao,
          uso_continuo,
          categoria
        )
      )
    `
    )
    .eq('pharmacy_id', pharmacyId)
    .eq('sale_items.products.uso_continuo', true)
    .order('created_at', { ascending: false })

  if (error || !salesData) {
    console.error('Erro ao buscar vendas:', error)
    return []
  }

  // Agrupa por cliente e produto
  const grouped = new Map<string, CustomerPurchaseHistory>()

  for (const sale of salesData) {
    const customer = Array.isArray(sale.customers) ? sale.customers[0] : sale.customers

    for (const item of sale.sale_items) {
      // Pular items sem customer_id ou product_id
      if (!sale.customer_id || !item.product_id || !sale.created_at) {
        continue
      }

      const product = Array.isArray(item.products) ? item.products[0] : item.products
      const key = `${sale.customer_id}_${item.product_id}`

      if (!grouped.has(key)) {
        grouped.set(key, {
          customerId: sale.customer_id,
          customerName: customer?.nome_completo || 'Cliente',
          customerPhone: customer?.whatsapp || undefined,
          productId: item.product_id,
          productName: product?.descricao || 'Produto',
          purchases: [],
        })
      }

      grouped.get(key)!.purchases.push({
        date: sale.created_at,
        quantidade: item.quantidade,
      })
    }
  }

  return Array.from(grouped.values())
}

/**
 * Gera predições de recompra para uma farmácia
 */
export async function generateRepurchasePredictions(
  pharmacyId: string
): Promise<RepurchasePrediction[]> {
  const customersHistory = await getCustomersWithContinuousUseProducts(pharmacyId)

  const predictions: RepurchasePrediction[] = []
  const now = new Date()

  for (const history of customersHistory) {
    // Calcula intervalo médio baseado no histórico
    let expectedInterval = calculateAverageRepurchaseInterval(history.purchases)

    // Se não houver histórico suficiente, usa intervalo padrão
    if (!expectedInterval) {
      expectedInterval = 30 // Default: 30 dias para produtos de uso contínuo
    }

    // Pega a última compra
    const lastPurchase = history.purchases.reduce((latest, purchase) => {
      return new Date(purchase.date) > new Date(latest.date) ? purchase : latest
    })

    const lastPurchaseDate = new Date(lastPurchase.date)
    const daysSinceLastPurchase = Math.floor(
      (now.getTime() - lastPurchaseDate.getTime()) / (1000 * 60 * 60 * 24)
    )

    // Determina se deve contatar agora (90% do intervalo esperado ou mais)
    const shouldContactNow = daysSinceLastPurchase >= expectedInterval * 0.9

    if (shouldContactNow) {
      predictions.push({
        customerId: history.customerId,
        customerName: history.customerName,
        customerPhone: history.customerPhone,
        productId: history.productId,
        productName: history.productName,
        lastPurchaseDate: lastPurchase.date,
        daysSinceLastPurchase,
        expectedRepurchaseDays: expectedInterval,
        shouldContactNow: true,
        urgency: calculateUrgency(daysSinceLastPurchase, expectedInterval),
      })
    }
  }

  // Ordena por urgência (high > medium > low) e dias desde última compra
  predictions.sort((a, b) => {
    const urgencyOrder = { high: 3, medium: 2, low: 1 }
    if (urgencyOrder[a.urgency] !== urgencyOrder[b.urgency]) {
      return urgencyOrder[b.urgency] - urgencyOrder[a.urgency]
    }
    return b.daysSinceLastPurchase - a.daysSinceLastPurchase
  })

  return predictions
}

/**
 * Formata mensagem de WhatsApp para lembrete de recompra
 */
export function formatRepurchaseMessage(prediction: RepurchasePrediction): string {
  const greeting = getGreetingByTime()

  let message = `${greeting} ${prediction.customerName}! 👋\n\n`

  if (prediction.urgency === 'high') {
    message += `Notamos que já faz ${prediction.daysSinceLastPurchase} dias desde sua última compra de *${prediction.productName}*.\n\n`
    message += `Está na hora de repor! 💊\n\n`
  } else {
    message += `Passamos para lembrar sobre a reposição de *${prediction.productName}*.\n\n`
  }

  message += `Podemos separar para você?\n\n`
  message += `Responda SIM que organizamos tudo! 😊`

  return message
}

/**
 * Retorna saudação baseada no horário
 */
function getGreetingByTime(): string {
  const hour = new Date().getHours()

  if (hour < 12) {
    return 'Bom dia'
  } else if (hour < 18) {
    return 'Boa tarde'
  } else {
    return 'Boa noite'
  }
}

/**
 * Registra padrão de recompra na tabela de analytics
 */
export async function recordRepurchasePattern(
  pharmacyId: string,
  customerId: string,
  productId: string,
  intervalDays: number
): Promise<void> {
  const supabase = createAdminClient()

  await supabase.from('repurchase_patterns').upsert(
    {
      pharmacy_id: pharmacyId,
      customer_id: customerId,
      product_id: productId,
      dias_medio_entre_compras: intervalDays,
      primeira_compra_at: new Date().toISOString(),
      ultima_compra_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: 'pharmacy_id,customer_id,product_id',
    }
  )
}
