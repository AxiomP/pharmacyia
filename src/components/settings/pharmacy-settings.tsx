'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { completeSignupSchema, type CompleteSignupFormData } from '@/lib/validations/complete-signup'

export function PharmacySettings() {
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [isFetching, setIsFetching] = useState(true)
  const [userEmail, setUserEmail] = useState('')
  const supabase = createClient()

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CompleteSignupFormData>({
  // O .partial() faz com que o formulário não exija o 'plan' nesta tela específica
  resolver: zodResolver(completeSignupSchema.partial()), 
  })


  useEffect(() => {
    async function loadData() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          setUserEmail(user.email || '')
          
          // 1. Pega o vínculo na tabela users
          const { data: userData } = await (supabase
            .from('users')
            .select('pharmacy_id')
            .eq('id', user.id)
            .single() as any)

          if (userData?.pharmacy_id) {
            // 2. Pega os dados na tabela pharmacies
            const { data: pharmacy } = await (supabase
              .from('pharmacies')
              .select('*')
              .eq('id', userData.pharmacy_id)
              .single() as any)

            if (pharmacy) {
              reset({
                ...pharmacy,
                pix_key: pharmacy.pix_key || '',
                complemento: pharmacy.complemento || '',
              })
            }
          }
        }
      } catch (error) {
        console.error(error)
      } finally {
        setIsFetching(false)
      }
    }
    loadData()
  }, [reset, supabase])

  const onSubmit = async (data: CompleteSignupFormData) => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/pharmacy/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!response.ok) throw new Error()
      toast({ title: 'Sucesso', description: 'Dados salvos.' })
    } catch {
      toast({ title: 'Erro', description: 'Falha ao salvar.', variant: 'destructive' })
    } finally {
      setIsLoading(false)
    }
  }

  if (isFetching) return <div className="p-10 text-center"><Loader2 className="animate-spin inline" /></div>

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dados da Farmácia</CardTitle>
        <CardDescription>
          Gerencie as informações da sua farmácia, endereço e configurações de pagamento
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={handleSubmit(onSubmit, (errors) => console.log("Erros de validação:", errors))} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cnpj">CNPJ</Label>
              <Input id="cnpj" {...register('cnpj')} placeholder="00.000.000/0000-00" />
              {errors.cnpj && <p className="text-xs text-red-500">{errors.cnpj.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="razao_social">Razão Social</Label>
              <Input id="razao_social" {...register('razao_social')} placeholder="Farmácia ABC Ltda" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nome_fantasia">Nome Fantasia</Label>
              <Input id="nome_fantasia" {...register('nome_fantasia')} placeholder="Farmácia ABC" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" value={userEmail} disabled className="bg-muted" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="telefone">Telefone</Label>
              <Input id="telefone" {...register('telefone')} placeholder="(00) 00000-0000" />
            </div>
          </div>

          <hr />

          <div>
            <h3 className="text-lg font-semibold mb-4">Endereço</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="cep">CEP</Label>
                <Input id="cep" {...register('cep')} placeholder="00000-000" />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="endereco">Endereço</Label>
                <Input id="endereco" {...register('endereco')} placeholder="Rua, Avenida..." />
              </div>

              <div className="space-y-2">
                <Label htmlFor="numero">Número</Label>
                <Input id="numero" {...register('numero')} placeholder="123" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="complemento">Complemento</Label>
                <Input id="complemento" {...register('complemento')} placeholder="Sala 01" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bairro">Bairro</Label>
                <Input id="bairro" {...register('bairro')} placeholder="Centro" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cidade">Cidade</Label>
                <Input id="cidade" {...register('cidade')} placeholder="São Paulo" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="estado">Estado</Label>
                <select
                  id="estado"
                  {...register('estado')}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Selecione</option>
                  <option value="SP">SP</option>
                  <option value="RJ">RJ</option>
                  <option value="MG">MG</option>
                  {/* Adicionar outros conforme sua necessidade */}
                </select>
              </div>
            </div>
          </div>

          <hr />

          <div>
            <h3 className="text-lg font-semibold mb-4">Configurações PIX</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pix_key">Chave PIX</Label>
                <Input id="pix_key" {...register('pix_key')} placeholder="CPF, CNPJ, E-mail ou Telefone" />
                <p className="text-sm text-gray-500">
                  Chave PIX para receber pagamentos dos clientes
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={() => reset()}>Cancelar</Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Salvar Alterações'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}