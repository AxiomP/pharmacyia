import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { DashboardClientWrapper } from '@/components/dashboard/dashboard-client-wrapper'
import { canAccessDashboard } from '@/lib/subscription'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  // Verificar se está autenticado
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  if (!authUser) {
    redirect('/login')
  }

  // Verificar se o usuário completou o cadastro (existe na tabela users)
  const { data: user, error } = await supabase
    .from('users')
    .select('*, pharmacy:pharmacies(*)')
    .eq('id', authUser.id)
    .single()

  // Se não existe, redirecionar para completar cadastro (passo 2)
  if (error || !user) {
    redirect('/cadastro/passo-2')
  }

  // Verificar se a assinatura/trial está ativa
  const pharmacy = (user as any).pharmacy
  if (pharmacy) {
    const headersList = await headers()
    const pathname = headersList.get('x-pathname') || ''
    const isExpiredPage = pathname.includes('/assinatura-expirada')
    const isConfigPage = pathname.includes('/configuracoes')

    // 1. Se o status for pending_payment, mandamos para o callback verificar
    if (pharmacy.status === 'pending_payment') {
      redirect('/cadastro/callback')
    }

    const hasAccess = canAccessDashboard(pharmacy)

    // 2. CORREÇÃO DE ROTA (O que resolve o link preso):
    // Se ele TEM acesso mas o navegador ainda está na página de expirado,
    // forçamos o redirecionamento para a URL correta do dashboard.
    if (hasAccess && isExpiredPage) {
      redirect('/dashboard')
    }

    // 3. Bloqueio de acesso:
    // Se NÃO tem acesso e está tentando acessar páginas protegidas.
    if (!hasAccess && !isExpiredPage && !isConfigPage) {
      redirect('/dashboard/assinatura-expirada')
    }
  }

  return <DashboardClientWrapper user={user}>{children}</DashboardClientWrapper>
}
