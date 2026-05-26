import { createClient as createBrowserClient } from '@/lib/supabase/client'

// URL fixa de produção — não usa NEXT_PUBLIC_APP_URL para evitar localhost:3000
// quando a variável não foi definida corretamente no build.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://pharmacyia.com.br'

/**
 * Helpers de autenticação Client-side
 */

/**
 * Fazer logout (Client)
 */
export async function signOut() {
  const supabase = createBrowserClient()
  await supabase.auth.signOut()
}

/**
 * Fazer login com email e senha (Client)
 */
export async function signInWithPassword(email: string, password: string) {
  const supabase = createBrowserClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) throw error

  return data
}

/**
 * Criar conta com email e senha (Client)
 */
export async function signUpWithPassword(email: string, password: string) {
  const supabase = createBrowserClient()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${SITE_URL}/cadastro/passo-2`,
    },
  })

  if (error) throw error

  return data
}

/**
 * Login com Google OAuth (Client)
 */
export async function signInWithGoogle() {
  const supabase = createBrowserClient()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${SITE_URL}/auth/callback`,
    },
  })

  if (error) throw error

  return data
}

/**
 * Reenviar email de confirmação (Client)
 */
export async function resendConfirmationEmail(email: string) {
  const supabase = createBrowserClient()

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${SITE_URL}/cadastro/passo-2`,
    },
  })

  if (error) throw error

  return { success: true }
}

// --- NOVAS FUNÇÕES ABAIXO ---

/**
 * Envia o email de redefinição de senha
 */
export async function resetPasswordForEmail(email: string) {
  const supabase = createBrowserClient()
  
  // Aponta para o callback, que depois redireciona para a página de redefinição
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE_URL}/auth/callback?next=/redefinir-senha`,
  })

  if (error) throw error

  return true
}

/**
 * Atualiza a senha do usuário (usado quando o usuário já clicou no link do email e está logado)
 */
export async function updateUserPassword(password: string) {
  const supabase = createBrowserClient()
  
  const { error } = await supabase.auth.updateUser({
    password: password
  })

  if (error) throw error

  return true
}