'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/loading'
import { Eye, Calendar, XCircle } from 'lucide-react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { parseDBDate } from '@/lib/date-utils'
import { DeleteConfirmationDialog } from '@/components/ui/delete-confirmation-dialog'
import { useToast } from '@/hooks/use-toast'

interface SaleItem {
  id: string
  product_descricao: string
  quantidade: number
  preco_unitario: number
  preco_total: number
}

interface Sale {
  id: string
  data_venda: string
  valor_total: number
  metodo_pagamento: string | null
  status: string
  observacoes?: string | null
  customer: {
    id: string
    nome_completo: string
    cpf: string
  }
  items?: SaleItem[]
}

export function SaleList() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['sales'],
    queryFn: async () => {
      const response = await fetch('/api/sales?limit=50')
      if (!response.ok) {
        throw new Error('Erro ao carregar vendas')
      }
      const result = await response.json()
      return result.sales as Sale[]
    },
  })

  const formatCPF = (cpf: string | null) => {
  // Se o CPF for nulo, vazio ou indefinido, retorna uma mensagem padrão
  if (!cpf) return 'Não informado';
  
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value)
  }

  const formatDate = (dateString: string) => {
    // Usar Intl para garantir o fuso de São Paulo
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parseDBDate(dateString)).replace(',', ' às')
  }

  const viewDetails = async (sale: Sale) => {
    // Se já temos os itens, apenas mostrar
    if (sale.items && sale.items.length > 0) {
      setSelectedSale(sale)
      setShowModal(true)
      return
    }

    // Caso contrário, buscar os detalhes
    try {
      const response = await fetch(`/api/sales/${sale.id}`)
      if (response.ok) {
        const data = await response.json()
        setSelectedSale(data.sale)
        setShowModal(true)
      }
    } catch (error) {
      console.error('Erro ao buscar detalhes da venda:', error)
    }
  }

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return
    setIsCancelling(true)
    try {
      const response = await fetch(`/api/sales/${cancelTarget.id}`, { method: 'DELETE' })
      if (response.ok) {
        toast({ title: 'Venda cancelada com sucesso' })
        queryClient.invalidateQueries({ queryKey: ['sales'] })
      } else {
        const data = await response.json()
        toast({ title: 'Erro ao cancelar', description: data.error || 'Tente novamente', variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Erro ao cancelar', description: 'Erro de conexão', variant: 'destructive' })
    } finally {
      setIsCancelling(false)
      setCancelTarget(null)
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Vendas Recentes</CardTitle>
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
          <CardTitle>Vendas Recentes</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">Erro ao carregar vendas. Tente novamente.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Vendas Recentes</CardTitle>
            <div className="text-sm text-muted-foreground">
              {data?.length || 0} vendas
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!data || data.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              Nenhuma venda registrada ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 font-semibold">Data</th>
                    <th className="text-left p-2 font-semibold">Cliente</th>
                    <th className="text-left p-2 font-semibold">Pagamento</th>
                    <th className="text-right p-2 font-semibold">Valor Total</th>
                    <th className="text-center p-2 font-semibold">Status</th>
                    <th className="text-center p-2 font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((sale) => (
                    <tr key={sale.id} className="border-b hover:bg-muted/50">
                      <td className="p-2 text-sm">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          {formatDate(sale.data_venda)}
                        </div>
                      </td>
                      <td className="p-2">
                        <div className="font-medium">
                          {sale.customer?.nome_completo || 'Cliente não identificado'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {/* Verifica se existe o objeto customer e o cpf antes de formatar */}
                          {sale.customer?.cpf ? formatCPF(sale.customer.cpf) : 'Sem CPF'}
                        </div>
                      </td>
                      <td className="p-2 text-sm">
                        {sale.metodo_pagamento ? (
                          <span className="capitalize">{sale.metodo_pagamento}</span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-2 text-right font-semibold">
                        {formatCurrency(sale.valor_total)}
                      </td>
                      <td className="p-2 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                            sale.status === 'concluida'
                              ? 'bg-green-100 text-green-700'
                              : sale.status === 'cancelada'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-yellow-100 text-yellow-700'
                          }`}
                        >
                          {sale.status === 'concluida' ? 'Concluída' : sale.status}
                        </span>
                      </td>
                      <td className="p-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => viewDetails(sale)}
                            title="Ver detalhes"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {sale.status !== 'cancelada' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setCancelTarget(sale)}
                              title="Cancelar venda"
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal de Detalhes */}
      {showModal && selectedSale && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-auto">
            <div className="p-6 border-b">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Detalhes da Venda</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Informações da Venda */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Data</p>
                  <p className="font-medium">{formatDate(selectedSale.data_venda)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <p className="font-medium capitalize">{selectedSale.status}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Cliente</p>
                  <p className="font-medium">
                    {selectedSale.customer?.nome_completo || 'Não identificado'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {selectedSale.customer?.cpf ? formatCPF(selectedSale.customer.cpf) : 'CPF não informado'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pagamento</p>
                  <p className="font-medium capitalize">
                    {selectedSale.metodo_pagamento || '-'}
                  </p>
                </div>
              </div>

              {/* SEÇÃO DE OBSERVAÇÕES: Adicione aqui */}
              {selectedSale.observacoes && (
                <div className="bg-muted/50 p-3 rounded-md border">
                  <p className="text-xs text-muted-foreground uppercase font-semibold mb-1">
                    Observações:
                  </p>
                  <p className="text-sm italic text-foreground">
                    "{selectedSale.observacoes}"
                  </p>
                </div>
              )}
              
              {/* Itens da Venda */}
              {selectedSale.items && selectedSale.items.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Itens</h4>
                  <table className="w-full border">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left p-2 text-sm">Produto</th>
                        <th className="text-center p-2 text-sm">Qtd</th>
                        <th className="text-right p-2 text-sm">Preço Unit.</th>
                        <th className="text-right p-2 text-sm">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSale.items.map((item) => (
                        <tr key={item.id} className="border-t">
                          <td className="p-2 text-sm">{item.product_descricao}</td>
                          <td className="p-2 text-center text-sm">{item.quantidade}</td>
                          <td className="p-2 text-right text-sm">
                            {formatCurrency(item.preco_unitario)}
                          </td>
                          <td className="p-2 text-right text-sm font-semibold">
                            {formatCurrency(item.preco_total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-50 border-t-2">
                      <tr>
                        <td colSpan={3} className="p-2 text-right font-bold">
                          TOTAL:
                        </td>
                        <td className="p-2 text-right font-bold text-lg">
                          {formatCurrency(selectedSale.valor_total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="p-6 border-t flex justify-end">
              <Button onClick={() => setShowModal(false)}>Fechar</Button>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmationDialog
        open={!!cancelTarget}
        onOpenChange={(open) => { if (!open) setCancelTarget(null) }}
        title="Cancelar venda"
        description={`Tem certeza que deseja cancelar esta venda de ${cancelTarget ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cancelTarget.valor_total) : ''}? Esta ação não pode ser desfeita.`}
        onConfirm={handleCancelConfirm}
        isDeleting={isCancelling}
        confirmLabel="Cancelar venda"
      />
    </>
  )
}
