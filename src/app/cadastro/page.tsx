import { redirect } from 'next/navigation'

/**
 * Redirect de /cadastro para /cadastro/passo-1
 *
 * Este arquivo garante compatibilidade com links antigos
 * que apontavam para /cadastro antes da migração para Supabase Auth
 */
export default function CadastroPage() {
  redirect('/cadastro/passo-1')
}
