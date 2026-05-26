'use client'

import { useState, useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { customerSchema, type CustomerFormData } from '@/lib/validations/customer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Loader2 } from 'lucide-react'
import { CustomerHealthCard } from './customer-health-card'
import { TestReminderButton } from './test-reminder-button'

interface Customer {
  id: string
  nome_completo: string
  cpf: string | null
  email: string | null
  telefone: string | null
  whatsapp: string | null
  endereco: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string | null
  estado: string | null
  cep: string | null
  observacoes: string | null
}

interface EditCustomerModalProps {
  customer: Customer | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function EditCustomerModal({
  customer,
  open,
  onOpenChange,
  onSuccess,
}: EditCustomerModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
  })

  // Preencher o formulário com os dados do cliente quando abrir
  useEffect(() => {
    if (customer && open) {
      reset({
        nome_completo: customer.nome_completo,
        cpf: customer.cpf || '',
        email: customer.email || '',
        telefone: customer.telefone || '',
        whatsapp: customer.whatsapp || '',
        endereco: customer.endereco || '',
        numero: customer.numero || '',
        complemento: customer.complemento || '',
        bairro: customer.bairro || '',
        cidade: customer.cidade || '',
        estado: customer.estado || '',
        cep: customer.cep || '',
        observacoes: customer.observacoes || '',
      })
    }
  }, [customer, open, reset])

  const onSubmit = async (data: CustomerFormData) => {
    if (!customer) return

    setIsSubmitting(true)
    try {
      const response = await fetch(`/api/customers/${customer.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao atualizar cliente')
      }

      // Invalidar cache para atualizar a lista
      queryClient.invalidateQueries({ queryKey: ['customers'] })

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(error)
      alert(
        error instanceof Error ? error.message : 'Erro ao atualizar cliente. Tente novamente.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Cliente</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Dados Pessoais */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg border-b pb-2">Dados Pessoais</h3>

            <div className="grid gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_nome_completo">Nome Completo *</Label>
                <Input
                  id="edit_nome_completo"
                  placeholder="Nome completo do cliente"
                  {...register('nome_completo')}
                  className={errors.nome_completo ? 'border-destructive' : ''}
                />
                {errors.nome_completo && (
                  <p className="text-sm text-destructive">{errors.nome_completo.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_cpf">CPF</Label>
                  <Input
                    id="edit_cpf"
                    placeholder="000.000.000-00"
                    {...register('cpf')}
                    className={errors.cpf ? 'border-destructive' : ''}
                  />
                  {errors.cpf && (
                    <p className="text-sm text-destructive">{errors.cpf.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_email">E-mail</Label>
                  <Input
                    id="edit_email"
                    type="email"
                    placeholder="email@exemplo.com"
                    {...register('email')}
                    className={errors.email ? 'border-destructive' : ''}
                  />
                  {errors.email && (
                    <p className="text-sm text-destructive">{errors.email.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_telefone">Telefone</Label>
                  <Input
                    id="edit_telefone"
                    placeholder="(00) 00000-0000"
                    {...register('telefone')}
                    className={errors.telefone ? 'border-destructive' : ''}
                  />
                  {errors.telefone && (
                    <p className="text-sm text-destructive">{errors.telefone.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_whatsapp">WhatsApp</Label>
                  <Input
                    id="edit_whatsapp"
                    placeholder="(00) 00000-0000"
                    {...register('whatsapp')}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Endereço */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg border-b pb-2">Endereço</h3>

            <div className="grid gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_cep">CEP</Label>
                  <Input
                    id="edit_cep"
                    placeholder="00000-000"
                    {...register('cep')}
                    className={errors.cep ? 'border-destructive' : ''}
                  />
                  {errors.cep && (
                    <p className="text-sm text-destructive">{errors.cep.message}</p>
                  )}
                </div>

                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="edit_endereco">Endereço</Label>
                  <Input
                    id="edit_endereco"
                    placeholder="Rua, Avenida, etc."
                    {...register('endereco')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_numero">Número</Label>
                  <Input
                    id="edit_numero"
                    placeholder="123"
                    {...register('numero')}
                  />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="edit_bairro">Bairro</Label>
                  <Input
                    id="edit_bairro"
                    placeholder="Bairro"
                    {...register('bairro')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="edit_cidade">Cidade</Label>
                  <Input
                    id="edit_cidade"
                    placeholder="Cidade"
                    {...register('cidade')}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_estado">Estado</Label>
                  <Input
                    id="edit_estado"
                    placeholder="UF"
                    maxLength={2}
                    {...register('estado')}
                    className={errors.estado ? 'border-destructive' : ''}
                  />
                  {errors.estado && (
                    <p className="text-sm text-destructive">{errors.estado.message}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Perfil de Saude (CRM) */}
          {customer && (
            <CustomerHealthCard customerId={customer.id} />
          )}

          {/* Acoes (envio de teste) */}
          {customer && (
            <TestReminderButton
              customerId={customer.id}
              customerName={customer.nome_completo}
              hasWhatsapp={Boolean(customer.whatsapp)}
            />
          )}

          {/* Observações */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg border-b pb-2">Observações</h3>

            <div className="space-y-2">
              <Label htmlFor="edit_observacoes">Observações</Label>
              <textarea
                id="edit_observacoes"
                placeholder="Informações adicionais sobre o cliente..."
                rows={3}
                {...register('observacoes')}
                className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                'Salvar Alterações'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
