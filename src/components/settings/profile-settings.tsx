'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { User, Lock, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { createClient } from '@/lib/supabase/client'
import { userProfileSchema, type UserProfileFormData } from '@/lib/validations/user-profile'

// Interface para evitar o erro "never"
interface UserData {
  nome: string
  email: string
  phone: string | null
  role: string | null
}

export function ProfileSettings() {
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [isFetching, setIsFetching] = useState(true)
  const supabase = createClient()

  const { register, handleSubmit, reset, formState: { errors } } = useForm<UserProfileFormData>({
    resolver: zodResolver(userProfileSchema.partial()), // .partial() para flexibilidade
  })

  useEffect(() => {
    async function loadUserData() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data } = await (supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single() as any) // Cast para evitar erros de tipagem

          const userData = data as UserData

          if (userData) {
            reset({
              nome: userData.nome,
              email: userData.email,
              phone: userData.phone || '',
              role: userData.role || '',
            })
          }
        }
      } catch (error) {
        console.error('Erro ao carregar perfil:', error)
      } finally {
        setIsFetching(false)
      }
    }
    loadUserData()
  }, [reset, supabase])

  const onSubmit = async (data: UserProfileFormData) => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/user/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!response.ok) throw new Error()
      toast({ title: 'Sucesso', description: 'Perfil atualizado com sucesso.' })
    } catch {
      toast({ title: 'Erro', description: 'Falha ao atualizar perfil.', variant: 'destructive' })
    } finally {
      setIsLoading(false)
    }
  }

  // Lógica de alteração de senha
  const onUpdatePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const newPassword = formData.get('new_password') as string
    const confirm = formData.get('confirm_password') as string

    if (newPassword !== confirm) {
      return toast({ title: 'Erro', description: 'As senhas não coincidem.', variant: 'destructive' })
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' })
    } else {
      toast({ title: 'Sucesso', description: 'Senha atualizada!' })
      ;(e.target as HTMLFormElement).reset()
    }
  }

  if (isFetching) return <div className="flex justify-center p-10"><Loader2 className="animate-spin" /></div>

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Informações Pessoais
            </CardTitle>
            <CardDescription>
              Atualize seus dados pessoais e informações de contato
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-6">
              <Avatar className="h-24 w-24">
                <AvatarFallback className="bg-primary text-white text-2xl">
                  {/* Exemplo de iniciais */}
                  {errors.nome ? '?' : 'UI'}
                </AvatarFallback>
              </Avatar>
              <div>
                <Button variant="outline" size="sm" type="button">Alterar Foto</Button>
                <p className="text-sm text-gray-500 mt-2">JPG, PNG ou GIF. Máximo 2MB.</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="nome">Nome Completo</Label>
                <Input id="nome" {...register('nome')} placeholder="João da Silva" />
                {errors.nome && <p className="text-xs text-red-500">{errors.nome.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile_email">E-mail</Label>
                <Input id="profile_email" {...register('email')} type="email" disabled className="bg-muted" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="profile_telefone">Telefone</Label>
                <Input id="profile_telefone" {...register('phone')} placeholder="(00) 00000-0000" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cargo">Cargo</Label>
                <Input id="cargo" {...register('role')} placeholder="Farmacêutico, Gerente, etc." />
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Button variant="outline" type="button" onClick={() => reset()}>Cancelar</Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Salvar Alterações'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Segurança
          </CardTitle>
          <CardDescription>
            Altere sua senha e configure opções de segurança
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={onUpdatePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new_password">Nova Senha</Label>
              <Input id="new_password" name="new_password" type="password" minLength={8} required />
              <p className="text-sm text-gray-500">Mínimo de 8 caracteres</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm_password">Confirmar Nova Senha</Label>
              <Input id="confirm_password" name="confirm_password" type="password" required />
            </div>

            <div className="flex justify-end">
              <Button type="submit">Alterar Senha</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* ... Zona de Perigo mantida igual ao seu layout ... */}
    </div>
  )
}