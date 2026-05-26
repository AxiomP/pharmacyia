import { createClient as createServerClient } from '@/lib/supabase/server'

/**
 * Helpers de autenticação Server-side
 *
 * Para funções client-side, use '@/lib/supabase/auth.client'
 */

/**
 * Obter usuário autenticado (Server Components)
 * Retorna o usuário do Supabase Auth + dados da tabela users/pharmacy
 */
export async function getAuthenticatedUser() {
  const supabase = await createServerClient()

  // Pegar usuário do Supabase Auth
  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !authUser) {
    return null
  }

  // Buscar dados completos no banco (users + pharmacy)
  const { data: user, error: dbError } = await supabase
    .from('users')
    .select('*, pharmacy:pharmacies(*)')
    .eq('id', authUser.id)
    .single()

  if (dbError || !user) {
    // Usuário autenticado mas não existe no banco
    // (ainda não completou cadastro da farmácia)
    return {
      auth: authUser,
      needsOnboarding: true,
    }
  }

  const typedUser = user as any

  return {
    auth: authUser,
    ...typedUser,
    needsOnboarding: false,
  }
}

/**
 * Verificar se usuário está autenticado (Server)
 */
export async function isAuthenticated() {
  const supabase = await createServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  return !!user
}

/**
 * Verificar se usuário completou onboarding (tem farmácia)
 */
export async function hasCompletedOnboarding() {
  const supabase = await createServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return false

  const { data } = await supabase
    .from('users')
    .select('id')
    .eq('id', user.id)
    .single()

  return !!data
}
