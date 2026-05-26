'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema, type LoginFormData } from '@/lib/validations/auth'
import { signInWithPassword } from '@/lib/supabase/auth.client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { GoogleButton } from '@/components/auth/google-button'
import { useToast } from '@/hooks/use-toast'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)

    try {
      await signInWithPassword(data.email, data.password)

      toast({
        title: 'Login realizado!',
        description: 'Redirecionando...',
      })

      // Verificar se usuário completou onboarding
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data: userRecord } = await supabase
          .from('users')
          .select('id')
          .eq('id', user.id)
          .single()

        // Se não completou onboarding, redirecionar para passo-2
        if (!userRecord) {
          router.push('/cadastro/passo-2')
          return
        }
      }

      // Se completou, ir para dashboard
      router.push('/dashboard')
      router.refresh()
    } catch (error: any) {
      setIsLoading(false)
      toast({
        title: 'Erro ao fazer login',
        description:
          error.message === 'Invalid login credentials'
            ? 'Email ou senha incorretos'
            : error.message || 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <span className="text-3xl font-bold" style={{ fontFamily: 'Georgia, serif' }}>
              <span className="text-primary-600">Pharmacy</span>
              <span className="text-cyan-500">.IA</span>
            </span>
          </div>
          <CardTitle className="text-2xl text-center">Bem-vindo de volta!</CardTitle>
          <CardDescription className="text-center">
            Faça login para continuar
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Google OAuth Button */}
          <GoogleButton text="Continuar com Google" />

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-gray-500">Ou continue com email</span>
            </div>
          </div>

          {/* Email and Password Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                {...register('email')}
                disabled={isLoading}
              />
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                {...register('password')}
                disabled={isLoading}
              />
              {errors.password && (
                <p className="text-sm text-red-500">{errors.password.message}</p>
              )}
              <Link
                href="/recuperar-senha"
                className="text-sm text-primary hover:underline block text-right"
              >
                Esqueceu a senha?
              </Link>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                'Entrar'
              )}
            </Button>
          </form>

          {/* Signup Link */}
          <p className="text-center text-sm text-gray-600">
            Não tem uma conta?{' '}
            <Link
              href="/cadastro/passo-1"
              className="text-primary hover:underline font-medium"
            >
              Criar conta
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
