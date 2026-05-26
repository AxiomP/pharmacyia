import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { customerSchema } from '@/lib/validations/customer'
import { createConversationForCustomerDB } from '@/lib/whatsapp/db'
import { normalizeBrazilianPhone } from '@/lib/whatsapp/phone-utils'
import { getInstanceNameForPharmacy, sendTextMessageWithRetry, isConnected } from '@/lib/evolution'

// GET - Listar clientes
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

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
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar clientes da farmácia
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search')
    const limit = searchParams.get('limit')

    let query = supabase
      .from('customers')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)

    // Se houver termo de busca, filtrar
    if (search) {
      const searchTerm = `%${search}%`
      query = query.or(
        `nome_completo.ilike.${searchTerm},cpf.ilike.${searchTerm},telefone.ilike.${searchTerm},whatsapp.ilike.${searchTerm},email.ilike.${searchTerm}`
      )
    }

    // Ordenar e limitar resultados
    query = query.order('created_at', { ascending: false })

    if (limit) {
      query = query.limit(parseInt(limit))
    }

    const { data: customers, error } = await query

    if (error) {
      console.error('Erro ao buscar clientes:', error)
      return NextResponse.json({ error: 'Erro ao buscar clientes' }, { status: 500 })
    }

    return NextResponse.json({ customers })
  } catch (error) {
    console.error('Erro na API de clientes:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// POST - Criar cliente
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await request.json()

    // Validar dados
    const validationResult = customerSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const customerData = validationResult.data;

    // Buscar usuário e nome da farmácia no Supabase
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id, pharmacies(nome_fantasia, razao_social)')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id
    const pharmacyData = (user as any).pharmacies
    const pharmacyName: string =
      pharmacyData?.nome_fantasia || pharmacyData?.razao_social || 'nossa farmácia'

    // Buscar mensagem de boas-vindas configurada no chatbot
    const { data: chatbotConfig } = await supabase
      .from('chatbot_configs')
      .select('welcome_message')
      .eq('pharmacy_id', pharmacyId)
      .maybeSingle() as unknown as { data: { welcome_message: string | null } | null, error: unknown }

    // Verificar se CPF já está cadastrado nesta farmácia (apenas se CPF foi fornecido)
    const cpfClean = customerData.cpf?.replace(/\D/g, '') || null
    if (cpfClean) {
      const { data: existingCustomer } = await supabase
        .from('customers')
        .select('id')
        .eq('pharmacy_id', pharmacyId)
        .eq('cpf', cpfClean)
        .is('deleted_at', null)
        .single()

      if (existingCustomer) {
        return NextResponse.json(
          { error: 'Cliente com este CPF já cadastrado' },
          { status: 409 }
        )
      }
    }

    // Normalizar telefones para formato brasileiro padrão (55 + DDD + número)
    const normalizedTelefone = normalizeBrazilianPhone(customerData.telefone)
    const normalizedWhatsapp = normalizeBrazilianPhone(customerData.whatsapp)

    // Criar cliente
    const { data: newCustomer, error } = await supabase
      .from('customers')
      .insert({
        pharmacy_id: pharmacyId,
        nome_completo: customerData.nome_completo,
        // Verificamos se existe o dado antes de tentar fazer o replace
        cpf: customerData.cpf ? customerData.cpf.replace(/\D/g, '') : null,
        email: customerData.email || null,
        telefone: normalizedTelefone,
        endereco: customerData.endereco || null,
        numero: customerData.numero || null,
        complemento: customerData.complemento || null,
        bairro: customerData.bairro || null,
        cidade: customerData.cidade || null,
        estado: customerData.estado ? customerData.estado.toUpperCase() : null,
        cep: customerData.cep ? customerData.cep.replace(/\D/g, '') : null,
        whatsapp: normalizedWhatsapp,
        whatsapp_opt_in: customerData.whatsapp_opt_in ?? true,
        observacoes: customerData.observacoes || null,
        tags: customerData.tags || [],
      }as any)
      .select()
      .single()

    if (error) {
      console.error('Erro ao criar cliente:', error)
      return NextResponse.json({ error: 'Erro ao criar cliente' }, { status: 500 })
    }
    
    // Criar conversa WhatsApp automaticamente se o cliente tem telefone/whatsapp
    const phoneForConversation = customerData.whatsapp || customerData.telefone
    const customer = newCustomer as { id: string } | null
    if (phoneForConversation && customer) {
      try {
        // Cria o registro da conversa no banco
        await createConversationForCustomerDB(
          pharmacyId,
          customer.id,
          phoneForConversation,
          customerData.nome_completo
        )

        // Enviar mensagem de boas-vindas via WhatsApp (fire-and-forget)
        const instanceName = await getInstanceNameForPharmacy(pharmacyId)
        if (instanceName) {
          const connected = await isConnected(instanceName)
          if (!connected) {
            console.warn(`[Customers] WhatsApp não conectado (instância: ${instanceName}), mensagem de boas-vindas não será enviada`)
          } else {
            const firstName = customerData.nome_completo.split(' ')[0]
            const welcomeMessage =
              chatbotConfig?.welcome_message
                ? chatbotConfig.welcome_message
                    .replace(/\{nome\}/gi, firstName)
                    .replace(/\{farmácia\}/gi, pharmacyName)
                    .replace(/\{farmacia\}/gi, pharmacyName)
                : `Olá, ${firstName}! 👋 Bem-vindo(a) à ${pharmacyName}!\n` +
                  `Aqui você pode solicitar medicamentos, consultar preços e tirar dúvidas diretamente pelo WhatsApp.\n` +
                  `Como posso te ajudar hoje?`

            sendTextMessageWithRetry(phoneForConversation, welcomeMessage, instanceName)
              .then((result) => {
                if (!result.success) {
                  console.error('[Customers] Falha ao enviar boas-vindas:', result.error)
                } else {
                  console.log('[Customers] Mensagem de boas-vindas enviada para:', phoneForConversation)
                }
              })
              .catch((err) => {
                console.error('[Customers] Erro ao enviar boas-vindas:', err)
              })
          }
        }
      } catch (convError) {
        console.error('Erro ao processar mensagem inicial WhatsApp:', convError)
      }
    }

    return NextResponse.json({ customer: newCustomer }, { status: 201 })
  } catch (error) {
    console.error('Erro na API de clientes:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
