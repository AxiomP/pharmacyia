import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface UserRecord {
  id: string
  pharmacy_id: string | null
}

interface PharmacyRecord {
  status: string | null
}

/**
 * Callback route para OAuth e Recuperação de Senha
 */
export async function GET(request: NextRequest) {
  // URL fixa de produção — evita localhost:3000 quando x-forwarded-host não está configurado
  // corretamente no proxy reverso (Apache/Nginx) no runtime do Node.js.
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://pharmacyia.com.br'
  const code = request.nextUrl.searchParams.get('code')
  const next = request.nextUrl.searchParams.get('next')

  if (code) {
    const supabase = await createClient()

    // Capturar o resultado diretamente — evita dependência de cookie read-back
    // que pode retornar user=null logo após o exchange no contexto do Route Handler
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (error || !data.user) {
      return NextResponse.redirect(new URL('/login?error=auth_failed', origin))
    }

    // --- FLUXO DE REDEFINIÇÃO DE SENHA ---
    if (next === '/redefinir-senha') {
      return NextResponse.redirect(new URL('/redefinir-senha', origin))
    }

    // --- FLUXO DE LOGIN/CADASTRO (OAuth) ---
    const { data: _userRecord } = await supabase
      .from('users')
      .select('id, pharmacy_id')
      .eq('id', data.user.id)
      .single()

    // Cast necessário: @supabase/ssr 0.1.0 infere 'never' para selects com projeção de colunas
    const userRecord = _userRecord as UserRecord | null

    // Sem registro na tabela 'users' OU sem pharmacy_id → onboarding incompleto
    if (!userRecord || !userRecord.pharmacy_id) {
      return NextResponse.redirect(new URL('/cadastro/passo-2', origin))
    }

    // Verificar status da farmácia
    const { data: _pharmacy } = await supabase
      .from('pharmacies')
      .select('status')
      .eq('id', userRecord.pharmacy_id)
      .single()

    // Cast necessário: mesmo problema de inferência do @supabase/ssr 0.1.0
    const pharmacy = _pharmacy as PharmacyRecord | null

    if (pharmacy?.status === 'pending_payment') {
      return NextResponse.redirect(new URL('/cadastro/callback', origin))
    }

    // Farmácia ativa → dashboard (ou rota 'next' se especificada)
    return NextResponse.redirect(new URL(next || '/dashboard', origin))
  }

  // Sem code (erro ou acesso direto) → login
  return NextResponse.redirect(new URL('/login', origin))
}
