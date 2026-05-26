import { NextRequest, NextResponse } from 'next/server'
import { completeSignupSchema } from '@/lib/validations/complete-signup'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createSubscription } from '@/lib/mercadopago'
import { calculateSubscriptionEndDate } from '@/lib/subscription'
import { PLANS } from '@/lib/subscription'


/**
 * API para criar farmácia após usuário se autenticar
 * (Passo 2 do cadastro)
 */
export async function POST(request: NextRequest) {
  try {
    // Cliente normal para verificar autenticação
    const supabase = await createClient()

    // 1. Verificar se o usuário está autenticado
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json(
        { error: 'Usuário não autenticado' },
        { status: 401 }
      )
    }

    // 2. Validar dados do formulário
    const body = await request.json()
    const validatedData = completeSignupSchema.parse(body)

    // Cliente admin para operações que precisam bypass RLS
    // (usuário ainda não existe na tabela users, então RLS bloquearia)
    const supabaseAdmin = createAdminClient()

    // 3. Verificar se CNPJ já existe
    const { data: existingCnpj } = await supabaseAdmin
      .from('pharmacies')
      .select('id')
      .eq('cnpj', validatedData.cnpj)
      .single()

    if (existingCnpj) {
      return NextResponse.json(
        { error: 'CNPJ já cadastrado' },
        { status: 400 }
      )
    }

    // 4. Verificar se usuário já completou cadastro
    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('id', authUser.id)
      .single()

    if (existingUser) {
      return NextResponse.json(
        { error: 'Usuário já possui cadastro completo' },
        { status: 400 }
      )
    }

    // 5. Verificar se é bypass de desenvolvimento
    const skipPayment = process.env.NODE_ENV === 'development' && body.skipPayment === true

    // 6. Criar pharmacy no Supabase (usando admin client para bypass RLS)
    // 6. Criar pharmacy no Supabase (usando admin client para bypass RLS)
    const now = new Date()
    const trialEndsAt = new Date()
    trialEndsAt.setDate(trialEndsAt.getDate() + 30) // 30 dias de trial

    // Mapear plano do formulário para plano interno
    const planMapping: Record<string, 'basic' | 'premium'> = {
      basic: 'basic',
      complete: 'premium',
    }
    const internalPlan = planMapping[validatedData.plan] || 'basic'

    const { data: pharmacy, error: pharmacyError } = await supabaseAdmin
      .from('pharmacies')
      .insert({
        cnpj: validatedData.cnpj,
        razao_social: validatedData.razao_social,
        nome_fantasia: validatedData.nome_fantasia,
        email: authUser.email || '',
        telefone: validatedData.telefone,
        endereco: validatedData.endereco,
        numero: validatedData.numero,
        complemento: validatedData.complemento,
        bairro: validatedData.bairro,
        cidade: validatedData.cidade,
        estado: validatedData.estado,
        cep: validatedData.cep,
        status: skipPayment ? 'trial' : 'pending_payment',
        trial_ends_at: trialEndsAt.toISOString(), // Salva trial para todos por padrão
        subscription_plan: internalPlan,
        // ADICIONADO: Define datas iniciais para evitar colunas vazias
        subscription_starts_at: now.toISOString(),
        subscription_ends_at: trialEndsAt.toISOString(), // Define fim igual ao trial inicialmente
      })
      .select()
      .single()

    if (pharmacyError || !pharmacy) {
      console.error('Erro ao criar pharmacy:', pharmacyError)
      return NextResponse.json(
        { error: 'Erro ao criar farmácia no banco de dados' },
        { status: 500 }
      )
    }

    // 7. Criar user no Supabase vinculado ao auth user (usando admin client)
    const { error: userError } = await supabaseAdmin.from('users').insert({
      id: authUser.id, // Usar o mesmo ID do Supabase Auth
      pharmacy_id: pharmacy.id,
      nome: authUser.user_metadata?.name || validatedData.nome_fantasia,
      email: authUser.email || '',
      password_hash: 'supabase-auth', // Senha gerenciada pelo Supabase Auth
      role: 'admin',
      is_active: true,
    })

    if (userError) {
      console.error('Erro ao criar user:', userError)

      // Reverter criação da pharmacy
      await supabaseAdmin.from('pharmacies').delete().eq('id', pharmacy.id)

      return NextResponse.json(
        { error: 'Erro ao criar usuário no banco de dados' },
        { status: 500 }
      )
    }

    // 8. Criar configuração inicial do chatbot (usando admin client)
    await supabaseAdmin.from('chatbot_configs').insert({
      pharmacy_id: pharmacy.id,
      mensagem_boas_vindas: 'Olá! Bem-vindo à nossa farmácia. Como posso ajudá-lo?',
      mensagem_horario_fechado:
        'Desculpe, estamos fechados no momento. Nosso horário de funcionamento é de segunda a sexta das 8h às 20h.',
      mensagem_transferir_humano:
        'Vou transferir você para um de nossos atendentes. Por favor, aguarde.',
      auto_resposta_ativa: true,
      horario_funcionamento: {
        seg: { inicio: '08:00', fim: '20:00' },
        ter: { inicio: '08:00', fim: '20:00' },
        qua: { inicio: '08:00', fim: '20:00' },
        qui: { inicio: '08:00', fim: '20:00' },
        sex: { inicio: '08:00', fim: '20:00' },
        sab: { inicio: '09:00', fim: '18:00' },
        dom: null,
      },
    })

    // 9. Se pular pagamento em dev, retornar sucesso direto
    if (skipPayment) {
      // Opcional: fazer um update aqui se quiser garantir que as datas de assinatura 
      // também foram marcadas como trial ativo.
      return NextResponse.json({
        success: true,
        pharmacy_id: pharmacy.id,
        message: 'Cadastro completado com sucesso! (dev bypass)',
        redirect: '/dashboard',
      })
    }

    // 10. Criar assinatura no Mercado Pago
    try {
      const subscriptionResult = await createSubscription({
        pharmacyId: pharmacy.id,
        pharmacyEmail: authUser.email || '',
        pharmacyName: validatedData.nome_fantasia,
        planId: internalPlan,
      })

      // 11. Atualizar farmácia com ID da assinatura do MP
      console.log('[pharmacy/create] Salvando mp_subscription_id:', subscriptionResult.subscriptionId)

      const { error: updateMpError } = await supabaseAdmin
        .from('pharmacies')
        .update({
          mp_subscription_id: subscriptionResult.subscriptionId,
        })
        .eq('id', pharmacy.id)

      if (updateMpError) {
        console.error('[pharmacy/create] ❌ Erro ao salvar mp_subscription_id:', updateMpError)
      } else {
        console.log('[pharmacy/create] ✅ mp_subscription_id salvo com sucesso!')
      }

      // 12. Retornar initPoint para redirect ao Mercado Pago
      return NextResponse.json({
        success: true,
        pharmacy_id: pharmacy.id,
        init_point: subscriptionResult.initPoint,
        subscription_id: subscriptionResult.subscriptionId,
        message: 'Farmácia criada. Redirecionando para pagamento...',
      })
    } catch (mpError: any) {
      console.error('[MP] Erro ao criar assinatura:', mpError)

      const mpMessage = mpError?.cause?.message
        || mpError?.message
        || 'Erro desconhecido'

      console.error('[MP] Detalhes:', mpMessage)

      // ========== CLEANUP ATÔMICO ==========
      // Reverter todas as criações para permitir nova tentativa
      console.log('[Cleanup] Revertendo criações devido a falha no MP...')

      // 1. Deletar chatbot_config
      await supabaseAdmin
        .from('chatbot_configs')
        .delete()
        .eq('pharmacy_id', pharmacy.id)

      // 2. Deletar user
      await supabaseAdmin
        .from('users')
        .delete()
        .eq('id', authUser.id)

      // 3. Deletar pharmacy
      await supabaseAdmin
        .from('pharmacies')
        .delete()
        .eq('id', pharmacy.id)

      console.log('[Cleanup] Registros revertidos com sucesso')
      // =====================================

      return NextResponse.json(
        {
          error: `Falha ao configurar pagamento: ${mpMessage}. Por favor, tente novamente.`,
          shouldRetry: true,
        },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Erro ao completar cadastro:', error)

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json(
      { error: 'Erro ao processar cadastro' },
      { status: 500 }
    )
  }
}
