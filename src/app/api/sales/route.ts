import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createSaleSchema } from '@/lib/validations/sale'
import { createPixPaymentPreference } from '@/lib/mercadopago'
import type { Database } from '@/lib/database.types'

type SaleInsert = Database['public']['Tables']['sales']['Insert']
type SaleItemInsert = Database['public']['Tables']['sale_items']['Insert']
type PaymentInsert = Database['public']['Tables']['payments']['Insert']

// GET - Listar vendas (Mantido original)
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id
    const { searchParams } = new URL(request.url)
    const limit = searchParams.get('limit')
    const startDate = searchParams.get('start_date')
    const endDate = searchParams.get('end_date')

    let query = supabase
      .from('sales')
      .select(`*, customer:customers (id, nome_completo, cpf)`)
      .eq('pharmacy_id', pharmacyId)

    if (startDate) query = query.gte('data_venda', startDate)
    if (endDate) query = query.lte('data_venda', endDate)

    query = query.order('data_venda', { ascending: false })
    if (limit) query = query.limit(parseInt(limit))

    const { data: sales, error } = await query
    if (error) return NextResponse.json({ error: 'Erro ao buscar vendas' }, { status: 500 })

    return NextResponse.json({ sales })
  } catch (error) {
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}

// POST - Criar venda (ATUALIZADO COM TABELA PAYMENTS)
// POST - Criar venda (Versão com correções de Tipagem TS)
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await request.json()
    const validationResult = createSaleSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    }

    const saleData = validationResult.data

    // Buscar usuário e forçar o tipo para evitar erro de 'null'
    const { data: userData } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!userData) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (userData as { pharmacy_id: string }).pharmacy_id

    const valor_total = saleData.items.reduce((sum, item) => sum + item.preco_total, 0)

    const isPix = saleData.metodo_pagamento === 'pix'

    // 1. CRIAR A VENDA
    const saleInsertData: SaleInsert = {
      pharmacy_id: pharmacyId,
      customer_id: saleData.customer_id,
      data_venda: saleData.data_venda || new Date().toISOString(),
      valor_total,
      origem: saleData.origem,
      // PIX fica aguardando confirmação; outros métodos concluem imediatamente
      status: isPix ? 'aguardando_pagamento' : 'concluida',
    }

    const { data: newSale, error: saleError } = await supabase
      .from('sales')
      .insert(saleInsertData as never)
      .select()
      .single()

    if (saleError || !newSale) {
      console.error('Erro ao criar venda:', saleError)
      return NextResponse.json({ error: 'Erro ao criar venda no banco' }, { status: 500 })
    }

    // Usamos uma constante tipada para o ID da venda recém-criada
    const saleId = (newSale as { id: string }).id

    // 1b. INTEGRAÇÃO PIX - Criar preferência no MercadoPago
    let pixInitPoint: string | null = null

    if (isPix) {
      try {
        // Buscar email do cliente para o pagador
        let payerEmail = 'comprador@farmacia.com'
        if (saleData.customer_id) {
          const { data: customer } = await supabase
            .from('customers')
            .select('email')
            .eq('id', saleData.customer_id as string)
            .single()
          const customerTyped = customer as { email: string | null } | null
          if (customerTyped?.email) {
            payerEmail = customerTyped.email
          }
        }

        const baseUrl = process.env.NEXT_PUBLIC_APP_URL
        const pixResult = await createPixPaymentPreference({
          saleId,
          amount: valor_total,
          description: `Compra em farmácia - ${saleData.items.length} item(s)`,
          payerEmail,
          pharmacyId,
          backUrl: `${baseUrl}/dashboard/vendas`,
        })

        pixInitPoint = pixResult.initPoint

        // Atualizar venda com o preference_id
        await supabase
          .from('sales')
          .update({ mercadopago_preference_id: pixResult.preferenceId } as never)
          .eq('id', saleId)

        console.log('[Sales-PIX] Preferência criada:', pixResult.preferenceId)
      } catch (pixError) {
        console.error('[Sales-PIX] Erro ao criar preferência PIX:', pixError)
        // Não bloquear a venda - o lojista pode tentar gerar manualmente
      }
    }

    // 2. CRIAR O REGISTRO DE PAGAMENTO
    // Note: payments table is for subscription payments, not sale transactions
    // The sale_id field doesn't exist in the schema - payments are linked via subscription_id
    const paymentInsertData: PaymentInsert = {
      pharmacy_id: pharmacyId,
      valor: valor_total,
      metodo: saleData.metodo_pagamento,
      status: 'pago',
      paid_at: new Date().toISOString(),
      due_date: new Date().toISOString().split('T')[0],
    }

    const { error: paymentError } = await supabase
      .from('payments')
      .insert(paymentInsertData as never)

    if (paymentError) {
      console.error('Erro ao registrar pagamento:', paymentError)
    }

    // 3. CRIAR ITENS DA VENDA
    const saleItems: SaleItemInsert[] = saleData.items.map((item) => ({
      sale_id: saleId,
      product_id: item.product_id,
      product_descricao: item.product_descricao,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario,
      preco_total: item.preco_total,
      product_ean: item.product_ean || null,
      quantidade_comprimidos: item.quantidade_comprimidos || null,
      dosagem_ml: item.dosagem_ml || null,
    }))

    const { error: itemsError } = await supabase
      .from('sale_items')
      .insert(saleItems as never)

    if (itemsError) {
      await supabase.from('sales').delete().eq('id', saleId)
      return NextResponse.json({ error: 'Erro ao criar itens' }, { status: 500 })
    }

    // 4. AUTO-CRIAR LEMBRETES para produtos de uso continuo
    if (saleData.customer_id) {
      scheduleRepurchaseReminders(
        supabase, pharmacyId, saleId,
        saleData.customer_id as string, saleData.items
      ).catch(err => console.error('[Sales] Erro ao agendar lembretes:', err))
    }

    return NextResponse.json({
      sale: newSale,
      ...(pixInitPoint ? { pixInitPoint } : {}),
    }, { status: 201 })
  } catch (error) {
    console.error('Erro na API:', error)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}

/**
 * Agenda lembretes de recompra para produtos de uso continuo
 */
async function scheduleRepurchaseReminders(
  supabase: Awaited<ReturnType<typeof createClient>>,
  pharmacyId: string,
  saleId: string,
  customerId: string,
  items: Array<{ product_id: string; product_descricao?: string; quantidade?: number }>
): Promise<void> {
  const { createAdminClient } = await import('@/lib/supabase/admin')
  const admin = createAdminClient()

  for (const item of items) {
    const { data: product } = await supabase
      .from('products')
      .select('uso_continuo, descricao, categoria')
      .eq('id', item.product_id)
      .single()

    const typedProduct = product as { uso_continuo: boolean; descricao: string; categoria: string | null } | null
    if (!typedProduct?.uso_continuo) continue

    const intervalDays = 27
    const reminderDate = new Date()
    reminderDate.setDate(reminderDate.getDate() + intervalDays)

    const { data: existing } = await admin
      .from('scheduled_reminders')
      .select('id')
      .eq('pharmacy_id', pharmacyId)
      .eq('customer_id', customerId)
      .eq('product_id', item.product_id)
      .eq('status', 'pending')
      .limit(1)

    if (existing && existing.length > 0) {
      console.log(`[Sales] Lembrete ja existe para produto ${item.product_id}`)
      continue
    }

    await admin
      .from('scheduled_reminders')
      .insert({
        pharmacy_id: pharmacyId,
        customer_id: customerId,
        product_id: item.product_id,
        reminder_type: 'repurchase',
        message_template: '{greeting} {customer_name}!\n\nPassamos para lembrar sobre a reposicao de *{product_name}*.\n\nDeseja que a gente separe para voce?',
        message_variables: { customer_name: 'Cliente', product_name: typedProduct.descricao },
        scheduled_for: reminderDate.toISOString(),
        scheduled_date: reminderDate.toISOString().split('T')[0],
        status: 'pending',
        metadata: { source: 'auto_sale', sale_id: saleId },
      })

    console.log(`[Sales] Lembrete agendado para ${reminderDate.toISOString().split('T')[0]} - ${typedProduct.descricao}`)
  }
}