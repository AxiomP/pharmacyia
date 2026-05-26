import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { completeSignupSchema } from '@/lib/validations/complete-signup'
import type { Database } from '@/lib/database.types'

type PharmacyUpdate = Database['public']['Tables']['pharmacies']['Update']

export async function PATCH(req: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

    // Busca o pharmacy_id do usuário logado na tabela 'users'
    const { data: userData } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    const pharmacyId = (userData as { pharmacy_id: string } | null)?.pharmacy_id
    if (!pharmacyId) {
      return NextResponse.json({ error: 'Farmácia não encontrada' }, { status: 404 })
    }

    const json = await req.json()
    const body = completeSignupSchema.partial().parse(json)

    const updateData: PharmacyUpdate = {
      cnpj: body.cnpj,
      razao_social: body.razao_social,
      nome_fantasia: body.nome_fantasia,
      telefone: body.telefone,
      cep: body.cep,
      endereco: body.endereco,
      numero: body.numero,
      complemento: body.complemento || null,
      bairro: body.bairro,
      cidade: body.cidade,
      estado: body.estado,
      pix_key: body.pix_key || null,
    }

    const { error } = await supabase
      .from('pharmacies')
      .update(updateData as never)
      .eq('id', pharmacyId)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Erro na API:', error)
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
}