'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/loading'
import { formatCPF, formatPhone } from '@/lib/utils'
import { Search, MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { EditCustomerModal } from './edit-customer-modal'
import { DeleteConfirmationDialog } from '@/components/ui/delete-confirmation-dialog'
import { useToast } from '@/hooks/use-toast'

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
  created_at: string
}

export function CustomerList() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => {
      const response = await fetch('/api/customers')
      if (!response.ok) {
        throw new Error('Erro ao carregar clientes')
      }
      const result = await response.json()
      return result.customers as Customer[]
    },
  })

  // Filtrar clientes baseado no termo de busca
  const filteredCustomers = data?.filter((customer) => {
    const search = searchTerm.toLowerCase()
    return (
      customer.nome_completo.toLowerCase().includes(search) ||
      customer.cpf?.includes(search) ||
      customer.email?.toLowerCase().includes(search) ||
      customer.telefone?.includes(search) ||
      customer.whatsapp?.includes(search) ||
      customer.cidade?.toLowerCase().includes(search)
    )
  })

  const handleWhatsAppClick = (customer: Customer) => {
    const phone = customer.whatsapp || customer.telefone
    if (phone) {
      router.push(`/dashboard/whatsapp?phone=${phone}`)
    }
  }

  const handleEditClick = (customer: Customer) => {
    setSelectedCustomer(customer)
    setIsEditModalOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/customers/${deleteTarget.id}`, { method: 'DELETE' })
      if (response.ok) {
        toast({ title: 'Cliente excluído com sucesso' })
        queryClient.invalidateQueries({ queryKey: ['customers'] })
      } else {
        const data = await response.json()
        toast({ title: 'Erro ao excluir', description: data.error || 'Tente novamente', variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Erro ao excluir', description: 'Erro de conexão', variant: 'destructive' })
    } finally {
      setIsDeleting(false)
      setDeleteTarget(null)
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Clientes Cadastrados</CardTitle>
        </CardHeader>
        <CardContent className="flex justify-center py-8">
          <Spinner />
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Clientes Cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">Erro ao carregar clientes. Tente novamente.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Clientes Cadastrados</CardTitle>
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar por nome, CPF, telefone, email ou cidade..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </CardHeader>
      <CardContent>
        {!filteredCustomers || filteredCustomers.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nenhum cliente cadastrado ainda.
          </p>
        ) : (
          <div className="rounded-md border overflow-hidden">
            <div className="max-h-[500px] overflow-y-auto overflow-x-auto">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-white shadow-sm z-10">
                  <tr className="border-b bg-slate-50">
                    <th className="text-left p-2 font-semibold">Nome</th>
                    <th className="text-left p-2 font-semibold">CPF</th>
                    <th className="text-left p-2 font-semibold">Telefone</th>
                    <th className="text-left p-2 font-semibold">E-mail</th>
                    <th className="text-left p-2 font-semibold">Cidade/UF</th>
                    <th className="text-center p-2 font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-2">{customer.nome_completo}</td>
                      <td className="p-2 font-mono text-sm">{formatCPF(customer.cpf) || '-'}</td>
                      <td className="p-2">
                        {customer.telefone ? formatPhone(customer.telefone) : '-'}
                      </td>
                      <td className="p-2">{customer.email || '-'}</td>
                      <td className="p-2">
                        {customer.cidade && customer.estado
                          ? `${customer.cidade}/${customer.estado}`
                          : '-'}
                      </td>
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditClick(customer)}
                            title="Editar cliente"
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {(customer.whatsapp || customer.telefone) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleWhatsAppClick(customer)}
                              title="Abrir conversa no WhatsApp"
                              className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(customer)}
                            title="Excluir cliente"
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredCustomers.length > 5 && (
              <div className="px-4 py-2 text-xs text-muted-foreground text-center border-t bg-slate-50">
                Mostrando {filteredCustomers.length} clientes - Role para ver mais
              </div>
            )}
          </div>
        )}
      </CardContent>

      <EditCustomerModal
        customer={selectedCustomer}
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
      />

      <DeleteConfirmationDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Excluir cliente"
        description={`Tem certeza que deseja excluir o cliente "${deleteTarget?.nome_completo}"? Esta ação não pode ser desfeita.`}
        onConfirm={handleDeleteConfirm}
        isDeleting={isDeleting}
      />
    </Card>
  )
}
