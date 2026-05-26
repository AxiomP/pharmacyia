'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { completeSignupSchema, type CompleteSignupFormData } from '@/lib/validations/complete-signup'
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
import { useToast } from '@/hooks/use-toast'
import { Loader2, Check, LogIn } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function CadastroPasso2Page() {
  const router = useRouter()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isLoadingCep, setIsLoadingCep] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [isLoadingUser, setIsLoadingUser] = useState(true)

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<CompleteSignupFormData>({
    resolver: zodResolver(completeSignupSchema),
    defaultValues: {
      plan: 'basic',
    },
  })

  const selectedPlan = watch('plan')
  const cep = watch('cep')

  // Carregar usuário autenticado
  useEffect(() => {
    const loadUser = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/cadastro/passo-1')
        return
      }

      setUser(user)
      setIsLoadingUser(false)
    }

    loadUser()
  }, [router])

  const handleBackToLogin = async () => {
    setIsLoggingOut(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  // Buscar CEP na API ViaCEP
  const handleCepBlur = async () => {
    if (!cep || cep.replace(/\D/g, '').length !== 8) return

    setIsLoadingCep(true)

    try {
      const cepClean = cep.replace(/\D/g, '')
      const response = await fetch(`https://viacep.com.br/ws/${cepClean}/json/`)
      const data = await response.json()

      if (data.erro) {
        toast({
          title: 'CEP não encontrado',
          description: 'Verifique o CEP digitado.',
          variant: 'destructive',
        })
        return
      }

      setValue('endereco', data.logradouro)
      setValue('bairro', data.bairro)
      setValue('cidade', data.localidade)
      setValue('estado', data.uf)
    } catch (error) {
      toast({
        title: 'Erro ao buscar CEP',
        description: 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setIsLoadingCep(false)
    }
  }

  const onSubmit = async (data: CompleteSignupFormData & { skipPayment?: boolean }) => {
    setIsLoading(true)

    try {
      const response = await fetch('/api/pharmacy/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao completar cadastro')
      }

      // Se tem init_point, redirecionar para Mercado Pago
      if (result.init_point) {
        toast({
          title: 'Redirecionando para pagamento...',
          description: 'Você será redirecionado ao Mercado Pago.',
        })

        // Redirecionar para checkout do Mercado Pago
        window.location.href = result.init_point
        return
      }

      // Se não tem init_point (bypass dev), ir direto para dashboard
      toast({
        title: 'Cadastro completado!',
        description: 'Bem-vindo ao Pharmacy.IA!',
      })

      setTimeout(() => {
        router.push(result.redirect || '/dashboard')
        router.refresh()
      }, 1000)
    } catch (error) {
      setIsLoading(false)
      toast({
        title: 'Erro ao completar cadastro',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  // Mostrar loading enquanto carrega o usuário
  if (isLoadingUser) {
    return (
      <div className="min-h-screen bg-gradient-primary flex items-center justify-center">
        <div className="text-center">
          <span className="text-4xl font-bold text-white" style={{ fontFamily: 'Georgia, serif' }}>
            Pharmacy<span className="text-cyan-300">.IA</span>
          </span>
          <div className="mt-4">
            <Loader2 className="h-6 w-6 animate-spin text-white mx-auto" />
          </div>
        </div>
      </div>
    )
  }

  // Se não estiver autenticado, não mostrar nada (vai redirecionar)
  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl">
        <CardHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
              <Check className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <CardTitle className="text-3xl">Quase lá!</CardTitle>
              <CardDescription className="text-base mt-1">
                Passo 2 de 2: Conte-nos sobre sua farmácia
              </CardDescription>
            </div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <p className="text-sm text-blue-800">
              <strong>Email:</strong> {user.email}
            </p>
            <p className="text-xs text-blue-600 mt-1">
              Sua conta foi criada! Agora precisamos de algumas informações sobre sua farmácia para começar.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Dados da Farmácia */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Dados da Farmácia</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cnpj">CNPJ *</Label>
                  <Input
                    id="cnpj"
                    placeholder="00.000.000/0000-00"
                    {...register('cnpj')}
                    maxLength={18}
                  />
                  {errors.cnpj && (
                    <p className="text-sm text-red-500">{errors.cnpj.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="telefone">Telefone *</Label>
                  <Input
                    id="telefone"
                    placeholder="(00) 00000-0000"
                    {...register('telefone')}
                    maxLength={15}
                  />
                  {errors.telefone && (
                    <p className="text-sm text-red-500">{errors.telefone.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="razao_social">Razão Social *</Label>
                  <Input
                    id="razao_social"
                    placeholder="Farmácia XYZ LTDA"
                    {...register('razao_social')}
                  />
                  {errors.razao_social && (
                    <p className="text-sm text-red-500">
                      {errors.razao_social.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nome_fantasia">Nome Fantasia *</Label>
                  <Input
                    id="nome_fantasia"
                    placeholder="Farmácia XYZ"
                    {...register('nome_fantasia')}
                  />
                  {errors.nome_fantasia && (
                    <p className="text-sm text-red-500">
                      {errors.nome_fantasia.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Endereço */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Endereço</h3>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cep">CEP *</Label>
                  <div className="relative">
                    <Input
                      id="cep"
                      placeholder="00000-000"
                      {...register('cep')}
                      onBlur={handleCepBlur}
                      maxLength={9}
                    />
                    {isLoadingCep && (
                      <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-gray-400" />
                    )}
                  </div>
                  {errors.cep && (
                    <p className="text-sm text-red-500">{errors.cep.message}</p>
                  )}
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="endereco">Endereço *</Label>
                  <Input
                    id="endereco"
                    placeholder="Rua, Avenida..."
                    {...register('endereco')}
                  />
                  {errors.endereco && (
                    <p className="text-sm text-red-500">{errors.endereco.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="numero">Número *</Label>
                  <Input id="numero" placeholder="123" {...register('numero')} />
                  {errors.numero && (
                    <p className="text-sm text-red-500">{errors.numero.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="complemento">Complemento</Label>
                  <Input
                    id="complemento"
                    placeholder="Sala, Andar..."
                    {...register('complemento')}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bairro">Bairro *</Label>
                  <Input id="bairro" placeholder="Centro" {...register('bairro')} />
                  {errors.bairro && (
                    <p className="text-sm text-red-500">{errors.bairro.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cidade">Cidade *</Label>
                  <Input id="cidade" placeholder="São Paulo" {...register('cidade')} />
                  {errors.cidade && (
                    <p className="text-sm text-red-500">{errors.cidade.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="estado">Estado *</Label>
                  <Input
                    id="estado"
                    placeholder="SP"
                    {...register('estado')}
                    maxLength={2}
                  />
                  {errors.estado && (
                    <p className="text-sm text-red-500">{errors.estado.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Plano */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Escolha seu Plano</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div
                  className={`border-2 rounded-lg p-4 cursor-pointer transition-colors ${
                    selectedPlan === 'basic'
                      ? 'border-primary bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setValue('plan', 'basic')}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="font-semibold">Plano Básico</h4>
                    <input
                      type="radio"
                      {...register('plan')}
                      value="basic"
                      className="mt-1"
                    />
                  </div>
                  <p className="text-2xl font-bold mb-2">
                    R$ 99,90<span className="text-sm font-normal">/mês</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Ideal para começar com gestão de clientes e chatbot
                  </p>
                </div>

                <div
                  className={`border-2 rounded-lg p-4 cursor-pointer transition-colors ${
                    selectedPlan === 'complete'
                      ? 'border-primary bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setValue('plan', 'complete')}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="font-semibold">Pharmacy.IA</h4>
                    <input
                      type="radio"
                      {...register('plan')}
                      value="complete"
                      className="mt-1"
                    />
                  </div>
                  <p className="text-2xl font-bold mb-2">
                    R$ 129,90<span className="text-sm font-normal">/mês</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Todos os recursos + IA de recompra e analytics avançados
                  </p>
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Você terá 14 dias de teste grátis. Cancele quando quiser.
              </p>
            </div>

            {/* Dev bypass - apenas em desenvolvimento */}
            {process.env.NODE_ENV === 'development' && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('skipPayment' as any)}
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm text-yellow-800">
                    [DEV] Pular pagamento e ativar trial direto
                  </span>
                </label>
              </div>
            )}

            <div className="flex flex-col gap-4">
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processando...
                  </>
                ) : (
                  'Continuar para pagamento'
                )}
              </Button>

              <p className="text-center text-xs text-gray-500">
                Ao continuar, você será redirecionado ao Mercado Pago para completar o pagamento.
                Você concorda com nossos Termos de Serviço e Política de Privacidade.
              </p>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-gray-500 hover:text-gray-700"
                onClick={handleBackToLogin}
                disabled={isLoading || isLoggingOut}
              >
                {isLoggingOut ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="mr-2 h-4 w-4" />
                )}
                Voltar ao login
              </Button>
            </div>

            {/* Progress Indicator */}
            <div className="pt-4">
              <div className="flex items-center justify-center gap-2">
                <div className="h-2 w-2 rounded-full bg-gray-300" />
                <div className="h-2 w-2 rounded-full bg-primary" />
              </div>
              <p className="text-center text-xs text-gray-500 mt-2">
                Passo 2 de 2
              </p>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
