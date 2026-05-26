import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Rotas protegidas que requerem autenticação
const protectedRoutes = ['/dashboard', '/cadastro/passo-2', '/cadastro/callback']

// Rotas públicas que usuários autenticados não devem acessar
const authRoutes = ['/login', '/cadastro/passo-1']

// Rotas de onboarding (permitidas para usuários autenticados sem cadastro completo)
const onboardingRoutes = ['/cadastro/passo-2', '/cadastro/callback']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Usa NEXT_PUBLIC_SITE_URL como base para redirects (mais confiável que request.nextUrl.origin
  // atrás de proxy reverso quando x-forwarded-host pode não estar corretamente propagado)
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin

  // Criar headers com pathname para o layout usar
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', pathname)

  // Criar response e cliente Supabase
  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: any) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  // Obter usuário autenticado
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isAuthenticated = !!user

  // Verificar se é uma rota protegida
  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  )

  // Verificar se é uma rota de autenticação
  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route))

  // Verificar se é uma rota de onboarding
  const isOnboardingRoute = onboardingRoutes.some((route) => pathname.startsWith(route))

  // Se é rota protegida e não está autenticado, redirecionar para login
  if (isProtectedRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL('/login', baseUrl))
  }

  // Se está autenticado, verificar se completou cadastro
  if (isAuthenticated && user) {
    // Buscar dados do usuário para verificar se completou onboarding
    const { data: userData } = await supabase
      .from('users')
      .select('pharmacy_id')
      .eq('id', user.id)
      .single()

    // Cast necessário: @supabase/ssr 0.1.0 infere 'never' para selects com projeção de colunas
    const typedUserData = userData as { pharmacy_id: string | null } | null
    const hasCompletedOnboarding = !!typedUserData?.pharmacy_id

    // Se não completou onboarding e está tentando acessar dashboard
    if (!hasCompletedOnboarding && pathname.startsWith('/dashboard')) {
      return NextResponse.redirect(new URL('/cadastro/passo-2', baseUrl))
    }

    // Se completou onboarding, verificar status da farmácia
    if (hasCompletedOnboarding && typedUserData?.pharmacy_id) {
      const { data: pharmacy } = await supabase
        .from('pharmacies')
        .select('status')
        .eq('id', typedUserData.pharmacy_id)
        .single()

      // Se a farmácia está pendente, force a ida para o callback SEM CACHE
      if (pharmacy?.status === 'pending_payment' && pathname.startsWith('/dashboard')) {
        const cbUrl = new URL('/cadastro/callback', baseUrl)
        const cbResponse = NextResponse.redirect(cbUrl)
        
        // ESTA É A CHAVE: Impede que o navegador cacheie o redirecionamento em produção
        cbResponse.headers.set('Cache-Control', 'no-store, max-age=0, must-revalidate')
        return cbResponse
      }
    }

    // Se completou onboarding e está em rota de autenticação ou
    // passo-2, ir para dashboard
    if (hasCompletedOnboarding && (isAuthRoute || pathname === '/cadastro/passo-2')) {
      const dashUrl = new URL('/dashboard', baseUrl)
      const dashResponse = NextResponse.redirect(dashUrl)
      
      // Garante que o dashboard tente carregar dados novos e não o estado "expirado"
      dashResponse.headers.set('Cache-Control', 'no-store, max-age=0, must-revalidate')
      return dashResponse
    }
  }

  // Se é rota de autenticação e está autenticado (sem completar onboarding)
  if (isAuthRoute && isAuthenticated) {
    return NextResponse.redirect(new URL('/cadastro/passo-2', baseUrl))
  }

  response.headers.set('Cache-Control', 'no-store, max-age=0, must-revalidate')
  response.headers.set('Pragma', 'no-cache')
  response.headers.set('Expires', '0')

  // Propagar x-forwarded-proto para compatibilidade com Apache como proxy reverso HTTPS
  const forwardedProto = request.headers.get('x-forwarded-proto')
  if (forwardedProto) {
    response.headers.set('x-forwarded-proto', forwardedProto)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.svg).*)',
  ],
}
