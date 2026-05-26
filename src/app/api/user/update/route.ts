import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { userProfileSchema } from '@/lib/validations/user-profile'
import type { Database } from '@/lib/database.types'

type UserUpdate = Database['public']['Tables']['users']['Update']

export async function PATCH(req: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

    const json = await req.json()
    // O partial() aqui é uma boa prática caso você queira enviar apenas um campo
    const body = userProfileSchema.partial().parse(json)

    const updateData: UserUpdate = {
      nome: body.nome,
      role: body.role,
      updated_at: new Date().toISOString(),
    }

    const { error } = await supabase
      .from('users')
      .update(updateData as never)
      .eq('id', user.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Erro ao atualizar usuário:', error)
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
}