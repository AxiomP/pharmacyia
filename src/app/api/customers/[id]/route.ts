import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { customerSchema } from '@/lib/validations/customer'
import { normalizeBrazilianPhone } from '@/lib/whatsapp/phone-utils'
import type { Database } from '@/lib/database.types'

type CustomerUpdate = Database['public']['Tables']['customers']['Update']

// GET - Buscar cliente por ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Buscar cliente
    const { data: customer, error } = await supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .single()

    if (error || !customer) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 })
    }

    return NextResponse.json({ customer })
  } catch (error) {
    console.error('Erro ao buscar cliente:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// PUT - Atualizar cliente
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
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

    const customerData = validationResult.data

    // Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Verificar se o cliente existe e pertence à farmácia
    const { data: existingCustomer } = await supabase
      .from('customers')
      .select('id')
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .is('deleted_at', null)
      .single()

    if (!existingCustomer) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 })
    }

    // Verificar se CPF já está cadastrado em outro cliente (se fornecido)
    const cpfClean = customerData.cpf?.replace(/\D/g, '') || null
    if (cpfClean) {
      const { data: duplicateCpf } = await supabase
        .from('customers')
        .select('id')
        .eq('pharmacy_id', pharmacyId)
        .eq('cpf', cpfClean)
        .neq('id', id)
        .is('deleted_at', null)
        .single()

      if (duplicateCpf) {
        return NextResponse.json(
          { error: 'Já existe outro cliente com este CPF' },
          { status: 409 }
        )
      }
    }

    // Normalizar telefones
    const normalizedTelefone = normalizeBrazilianPhone(customerData.telefone)
    const normalizedWhatsapp = normalizeBrazilianPhone(customerData.whatsapp)

    // Construir objeto tipado para update
    const updateData: CustomerUpdate = {
      nome_completo: customerData.nome_completo,
      cpf: cpfClean,
      email: customerData.email ?? null,
      telefone: normalizedTelefone,
      endereco: customerData.endereco ?? null,
      numero: customerData.numero ?? null,
      complemento: customerData.complemento ?? null,
      bairro: customerData.bairro ?? null,
      cidade: customerData.cidade ?? null,
      estado: customerData.estado ?? null,
      cep: customerData.cep ?? null,
      whatsapp: normalizedWhatsapp,
      whatsapp_opt_in: customerData.whatsapp_opt_in ?? true,
      observacoes: customerData.observacoes ?? null,
      tags: customerData.tags ?? [],
      updated_at: new Date().toISOString(),
    }

    // Atualizar cliente (cast necessário devido a limitação de tipagem do @supabase/ssr 0.1.x)
    const { data: updatedCustomer, error } = await supabase
      .from('customers')
      .update(updateData as never)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Erro ao atualizar cliente:', error)
      return NextResponse.json({ error: 'Erro ao atualizar cliente' }, { status: 500 })
    }

    return NextResponse.json({ customer: updatedCustomer })
  } catch (error) {
    console.error('Erro na API de clientes:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}

// DELETE - Soft delete do cliente
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createClient()

    // Verificar autenticação
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()

    if (authError || !authUser) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    // Buscar pharmacy_id do usuário
    const { data: user } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', authUser.id)
      .single()

    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    }

    const pharmacyId = (user as { pharmacy_id: string }).pharmacy_id

    // Soft delete (atualizar deleted_at)
    const deleteData: CustomerUpdate = { deleted_at: new Date().toISOString() }
    const { data: deletedRows, error } = await supabase
      .from('customers')
      .update(deleteData as never)
      .eq('id', id)
      .eq('pharmacy_id', pharmacyId)
      .select('id')

    if (error) {
      console.error('Erro ao excluir cliente:', error)
      return NextResponse.json({ error: 'Erro ao excluir cliente' }, { status: 500 })
    }

    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json({ error: 'Registro não encontrado ou sem permissão' }, { status: 404 })
    }

    // Desvincular customer_id das conversas associadas
    await supabase
      .from('conversations')
      .update({ customer_id: null } as never)
      .eq('customer_id', id)
      .eq('pharmacy_id', pharmacyId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Erro na API de clientes:', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
