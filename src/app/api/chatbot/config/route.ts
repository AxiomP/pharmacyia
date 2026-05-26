import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { chatbotConfigUpdateSchema } from '@/lib/validations/chatbot'
import type { Database } from '@/lib/database.types'

type ChatbotConfigInsert = Database['public']['Tables']['chatbot_configs']['Insert']
type ChatbotConfigUpdate = Database['public']['Tables']['chatbot_configs']['Update']

// Configurações padrão do chatbot
const DEFAULT_CONFIG = {
  welcome_message: 'Olá! 👋 Bem-vindo à nossa farmácia. Como posso ajudá-lo hoje?',
  away_message: 'Obrigado pela mensagem! Estamos fora do horário de atendimento. Retornaremos em breve.',
  transfer_message: 'Entendo que você gostaria de falar com um atendente. Vou transferir você agora. Por favor, aguarde um momento.',
  is_active: true,
  delay_seconds: 1,
  max_unknown_before_escalate: 3,
}

// GET - Buscar configuração do chatbot
export async function GET() {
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

    // Buscar configuração existente
    let { data: config, error } = await supabase
      .from('chatbot_configs')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .single()

    if (error && error.code !== 'PGRST116') {
      // PGRST116 = not found, que é esperado se não existe config
      console.error('Erro ao buscar configuração do chatbot:', error)
      return NextResponse.json({ error: 'Erro ao buscar configuração' }, { status: 500 })
    }

    // Se não existe configuração, criar uma com valores padrão
    if (!config) {
      const insertData: ChatbotConfigInsert = {
        pharmacy_id: pharmacyId,
        ...DEFAULT_CONFIG,
      }
      const { data: newConfig, error: insertError } = await supabase
        .from('chatbot_configs')
        .insert(insertData as never)
        .select()
        .single()

      if (insertError) {
        console.error('Erro ao criar configuração padrão:', insertError)
        return NextResponse.json({ error: 'Erro ao criar configuração' }, { status: 500 })
      }

      config = newConfig
    }

    return NextResponse.json({ config })
  } catch (error) {
    console.error('Erro na API de configuração do chatbot:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// PATCH - Atualizar configuração do chatbot
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await request.json()

    // Validar dados
    const validationResult = chatbotConfigUpdateSchema.safeParse(body)

    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Dados inválidos', details: validationResult.error.errors },
        { status: 400 }
      )
    }

    const configData = validationResult.data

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

    // Verificar se existe configuração
    const { data: existingConfig } = await supabase
      .from('chatbot_configs')
      .select('id')
      .eq('pharmacy_id', pharmacyId)
      .single()

    let updatedConfig

    if (existingConfig) {
      // Atualizar configuração existente
      const updateData: ChatbotConfigUpdate = {
        welcome_message: configData.welcome_message,
        away_message: configData.away_message,
        transfer_message: configData.transfer_message,
        is_active: configData.is_active,
        delay_seconds: configData.delay_seconds,
        max_unknown_before_escalate: configData.max_unknown_before_escalate,
      }
      const { data, error } = await supabase
        .from('chatbot_configs')
        .update(updateData as never)
        .eq('pharmacy_id', pharmacyId)
        .select()
        .single()

      if (error) {
        console.error('Erro ao atualizar configuração:', error)
        return NextResponse.json({ error: 'Erro ao atualizar configuração' }, { status: 500 })
      }

      updatedConfig = data
    } else {
      // Criar nova configuração
      const insertData: ChatbotConfigInsert = {
        welcome_message: configData.welcome_message || DEFAULT_CONFIG.welcome_message,
        away_message: configData.away_message || DEFAULT_CONFIG.away_message,
        transfer_message: configData.transfer_message || DEFAULT_CONFIG.transfer_message,
        is_active: configData.is_active ?? DEFAULT_CONFIG.is_active,
        delay_seconds: configData.delay_seconds ?? DEFAULT_CONFIG.delay_seconds,
        max_unknown_before_escalate: configData.max_unknown_before_escalate ?? DEFAULT_CONFIG.max_unknown_before_escalate,
        pharmacy_id: pharmacyId,
      }
      const { data, error } = await supabase
        .from('chatbot_configs')
        .insert(insertData as never)
        .select()
        .single()

      if (error) {
        console.error('Erro ao criar configuração:', error)
        return NextResponse.json({ error: 'Erro ao criar configuração' }, { status: 500 })
      }

      updatedConfig = data
    }

    return NextResponse.json({ config: updatedConfig })
  } catch (error) {
    console.error('Erro na API de configuração do chatbot:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
