'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { signupSchema, type SignupFormData } from '@/lib/validations/auth'
import { signUpWithPassword, resendConfirmationEmail } from '@/lib/supabase/auth.client'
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
import { Loader2, Mail, AlertCircle } from 'lucide-react'
import Link from 'next/link'

export default function CadastroPasso1Page() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [showEmailConfirmation, setShowEmailConfirmation] = useState(false)
  const [userEmail, setUserEmail] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
  })

  // Verificar se há erro de link expirado nos query params
  useEffect(() => {
    const error = searchParams.get('error')
    const errorCode = searchParams.get('error_code')
    const errorDescription = searchParams.get('error_description')

    if (error === 'access_denied' && errorCode === 'otp_expired') {
      toast({
        title: 'Link de confirmação expirado',
        description: errorDescription || 'O link de confirmação do email expirou ou é inválido. Por favor, solicite um novo link abaixo.',
        variant: 'destructive',
      })
    }
  }, [searchParams, toast])

  const onSubmit = async (data: SignupFormData) => {
    setIsLoading(true)

    try {
      const result = await signUpWithPassword(data.email, data.password)

      // Verificar se precisa confirmar email
      if (result.user && !result.user.email_confirmed_at) {
        setUserEmail(data.email)
        setShowEmailConfirmation(true)
        setIsLoading(false)

        toast({
          title: 'Conta criada!',
          description: 'Verifique seu email para confirmar sua conta.',
        })
      } else {
        // Se não precisa confirmar, redirecionar direto
        toast({
          title: 'Conta criada com sucesso!',
          description: 'Redirecionando para completar seu cadastro...',
        })

        setTimeout(() => {
          router.push('/cadastro/passo-2')
        }, 1000)
      }
    } catch (error) {
      setIsLoading(false)
      toast({
        title: 'Erro ao criar conta',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  const handleResendEmail = async () => {
    if (!userEmail) return

    setIsResending(true)

    try {
      await resendConfirmationEmail(userEmail)

      toast({
        title: 'Email reenviado!',
        description: 'Verifique sua caixa de entrada.',
      })
    } catch (error) {
      toast({
        title: 'Erro ao reenviar email',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsResending(false)
    }
  }

  // Se mostrar confirmação de email, exibir apenas essa mensagem
  if (showEmailConfirmation) {
    return (
      <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <div className="flex items-center justify-center mb-4">
              <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center">
                <Mail className="h-8 w-8 text-blue-600" />
              </div>
            </div>
            <CardTitle className="text-2xl text-center">Confirme seu email</CardTitle>
            <CardDescription className="text-center">
              Enviamos um link de confirmação para:
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-center font-medium text-blue-900">{userEmail}</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3 text-sm text-gray-600">
                <AlertCircle className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-gray-900 mb-1">
                    Verifique sua caixa de entrada
                  </p>
                  <p>
                    Clique no link de confirmação que enviamos para ativar sua conta e
                    continuar com o cadastro.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 text-sm text-gray-600">
                <AlertCircle className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-gray-900 mb-1">Não recebeu o email?</p>
                  <p>
                    Verifique sua pasta de spam ou clique no botão abaixo para reenviar.
                  </p>
                </div>
              </div>
            </div>

            <Button
              onClick={handleResendEmail}
              variant="outline"
              className="w-full"
              disabled={isResending}
            >
              {isResending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Reenviando...
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Reenviar email de confirmação
                </>
              )}
            </Button>

            <div className="text-center text-sm text-gray-500">
              <p>
                Após confirmar seu email, você será redirecionado automaticamente para
                completar seu cadastro.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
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
          <CardTitle className="text-2xl text-center">Criar sua conta</CardTitle>
          <CardDescription className="text-center">
            Passo 1 de 2: Crie sua conta para começar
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
              <p className="text-xs text-gray-500">
                Mínimo 8 caracteres, com letras e números
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar Senha</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="••••••••"
                {...register('confirmPassword')}
                disabled={isLoading}
              />
              {errors.confirmPassword && (
                <p className="text-sm text-red-500">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Criando conta...
                </>
              ) : (
                'Continuar'
              )}
            </Button>
          </form>

          {/* Login Link */}
          <p className="text-center text-sm text-gray-600">
            Já tem uma conta?{' '}
            <Link href="/login" className="text-primary hover:underline font-medium">
              Fazer login
            </Link>
          </p>

          {/* Progress Indicator */}
          <div className="pt-4">
            <div className="flex items-center justify-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary" />
              <div className="h-2 w-2 rounded-full bg-gray-300" />
            </div>
            <p className="text-center text-xs text-gray-500 mt-2">
              Passo 1 de 2
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
