import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

/**
 * Cliente Supabase com Service Role Key
 *
 * Este cliente bypassa Row Level Security (RLS) e deve ser usado
 * APENAS em API routes do servidor onde você já validou a autenticação
 * do usuário manualmente.
 *
 * ⚠️ NUNCA use este cliente no lado do cliente (browser)!
 * ⚠️ A SERVICE_ROLE_KEY tem privilégios totais no banco de dados.
 *
 * Casos de uso apropriados:
 * - Cadastro inicial de pharmacy + user (chicken-and-egg problem)
 * - Operações administrativas que precisam de acesso cross-tenant
 * - Processos em background que não têm contexto de usuário
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error(
      'Missing Supabase environment variables. Please check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local'
    )
  }

  return createClient<Database>(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
