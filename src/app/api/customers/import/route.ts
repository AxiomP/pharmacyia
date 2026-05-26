import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import Papa from 'papaparse'
import { customerImportSchema } from '@/lib/validations/customer'
import type { Database, Json } from '@/lib/database.types'

type CustomerInsert = Database['public']['Tables']['customers']['Insert']
type ImportInsert = Database['public']['Tables']['imports']['Insert']

interface ImportError {
  linha: number
  erro: string
  [key: string]: string | number  // Index signature for JSON compatibility
}

// POST - Importar clientes via CSV
export async function POST(request: NextRequest) {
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

    // Receber arquivo do FormData
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'Arquivo não fornecido' }, { status: 400 })
    }

    // Ler conteúdo do arquivo
    const text = await file.text()

    // Parse CSV
    const parseResult = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
    })

    const rows = parseResult.data as any[]

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Arquivo CSV vazio' }, { status: 400 })
    }

    // Validar e processar dados
    const validCustomers: CustomerInsert[] = []
    const errors: ImportError[] = []

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const lineNumber = i + 2 // +2 porque linha 1 é header, começando de 0

      try {
        // Validar com schema
        const validatedData = customerImportSchema.parse(row)

        // Validar CPF (remover caracteres especiais)
        const cpfLimpo = validatedData.cpf.replace(/\D/g, '')

        if (cpfLimpo.length !== 11) {
          errors.push({
            linha: lineNumber,
            erro: 'CPF deve ter 11 dígitos',
          })
          continue
        }

        // Verificar se CPF já existe para esta farmácia
        const { data: existingCustomer } = await supabase
          .from('customers')
          .select('id')
          .eq('pharmacy_id', pharmacyId)
          .eq('cpf', cpfLimpo)
          .is('deleted_at', null)
          .single()

        if (existingCustomer) {
          errors.push({
            linha: lineNumber,
            erro: `CPF ${cpfLimpo} já cadastrado`,
          })
          continue
        }

        // Adicionar à lista de clientes válidos
        validCustomers.push({
          pharmacy_id: pharmacyId,
          nome_completo: validatedData.nome_completo,
          cpf: cpfLimpo,
          email: validatedData.email || null,
          telefone: validatedData.telefone?.replace(/\D/g, '') || null,
          whatsapp: validatedData.whatsapp?.replace(/\D/g, '') || null,
          endereco: validatedData.endereco || null,
          numero: validatedData.numero || null,
          bairro: validatedData.bairro || null,
          cidade: validatedData.cidade || null,
          estado: validatedData.estado?.toUpperCase() || null,
          cep: validatedData.cep?.replace(/\D/g, '') || null,
          whatsapp_opt_in: true,
          tags: [],
        })
      } catch (error: any) {
        errors.push({
          linha: lineNumber,
          erro: error.message || 'Dados inválidos',
        })
      }
    }

    // Inserir clientes válidos em massa
    let insertedCount = 0
    if (validCustomers.length > 0) {
      const { data: insertedCustomers, error: insertError } = await supabase
        .from('customers')
        .insert(validCustomers as never)
        .select()

      if (insertError) {
        console.error('Erro ao inserir clientes:', insertError)
        return NextResponse.json(
          { error: 'Erro ao inserir clientes no banco de dados' },
          { status: 500 }
        )
      }

      insertedCount = insertedCustomers?.length || 0
    }

    // Registrar importação na tabela imports
    const importLogData: ImportInsert = {
      pharmacy_id: pharmacyId,
      user_id: authUser.id,
      tipo: 'customers',
      arquivo_original: file.name,
      total_linhas: rows.length,
      linhas_sucesso: insertedCount,
      linhas_erro: errors.length,
      status: 'completed',
      error_log: errors.length > 0 ? (errors as Json) : null,
      completed_at: new Date().toISOString(),
    }
    const { error: importLogError } = await supabase
      .from('imports')
      .insert(importLogData as never)

    if (importLogError) {
      console.error('Erro ao registrar importação:', importLogError)
      // Não retorna erro, apenas loga
    }

    // Retornar resultado
    return NextResponse.json({
      total: rows.length,
      sucesso: insertedCount,
      erros: errors.length,
      detalhes: errors.length > 0 ? errors : undefined,
    })
  } catch (error) {
    console.error('Erro na API de importação:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
