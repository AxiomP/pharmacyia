'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { createSaleSchema, type CreateSale, type SaleItem } from '@/lib/validations/sale'
import { Trash2, Plus, Search, Minus } from 'lucide-react'

interface Customer {
  id: string
  nome_completo: string
  cpf: string
}

interface Product {
  id: string
  descricao: string
  ean: string | null
  preco_venda: number | null
  quantidade_comprimidos: number | null
  dosagem_ml: number | null
}

export function SaleForm() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([])
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false)

  const [productSearch, setProductSearch] = useState('')
  const [productSuggestions, setProductSuggestions] = useState<Product[]>([])
  const [showProductSuggestions, setShowProductSuggestions] = useState(false)

  const [saleItems, setSaleItems] = useState<SaleItem[]>([])
  const [metodo_pagamento, setMetodoPagamento] = useState<string>('dinheiro')
  const [observacoes, setObservacoes] = useState<string>('')

  // Buscar clientes
  useEffect(() => {
    const fetchCustomers = async () => {
      if (customerSearch.length < 2) {
        setCustomerSuggestions([])
        return
      }

      try {
        const response = await fetch(`/api/customers?search=${customerSearch}&limit=10`)
        if (response.ok) {
          const data = await response.json()
          setCustomerSuggestions(data.customers)
        }
      } catch (error) {
        console.error('Erro ao buscar clientes:', error)
      }
    }

    const debounce = setTimeout(fetchCustomers, 300)
    return () => clearTimeout(debounce)
  }, [customerSearch])

  // Buscar produtos
  useEffect(() => {
    const fetchProducts = async () => {
      if (productSearch.length < 2) {
        setProductSuggestions([])
        return
      }

      try {
        const response = await fetch(`/api/products?search=${productSearch}&limit=10`)
        if (response.ok) {
          const data = await response.json()
          setProductSuggestions(data.products)
        }
      } catch (error) {
        console.error('Erro ao buscar produtos:', error)
      }
    }

    const debounce = setTimeout(fetchProducts, 300)
    return () => clearTimeout(debounce)
  }, [productSearch])

  const addProduct = (product: Product, quantidade: number = 1) => {
    const preco_unitario = product.preco_venda || 0
    const preco_total = preco_unitario * quantidade

    const newItem: SaleItem = {
      product_id: product.id,
      product_descricao: product.descricao,
      product_ean: product.ean,
      quantidade_comprimidos: product.quantidade_comprimidos,
      dosagem_ml: product.dosagem_ml,
      quantidade,
      preco_unitario,
      preco_total,
    }

    setSaleItems([...saleItems, newItem])
    setProductSearch('')
    setShowProductSuggestions(false)
  }

  const removeItem = (index: number) => {
    setSaleItems(saleItems.filter((_, i) => i !== index))
  }

  const updateItemQuantity = (index: number, quantidade: number) => {
    const updatedItems = [...saleItems]
    updatedItems[index].quantidade = quantidade
    updatedItems[index].preco_total = updatedItems[index].preco_unitario * quantidade
    setSaleItems(updatedItems)
  }

  const valorTotal = saleItems.reduce((sum, item) => sum + item.preco_total, 0)

  const mutation = useMutation({
    mutationFn: async (data: CreateSale) => {
      const response = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Erro ao criar venda')
      }

      return response.json()
    },
    onSuccess: () => {
      toast({
        title: 'Sucesso!',
        description: 'Venda registrada com sucesso.',
      })
      queryClient.invalidateQueries({ queryKey: ['sales'] })
      // Limpar formulário
      setSelectedCustomer(null)
      setCustomerSearch('')
      setSaleItems([])
      setMetodoPagamento('dinheiro')
      setObservacoes('')
    },
    onError: (error: Error) => {
      toast({
        title: 'Erro',
        description: error.message,
        variant: 'destructive',
      })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedCustomer) {
      toast({
        title: 'Atenção',
        description: 'Selecione um cliente',
        variant: 'destructive',
      })
      return
    }

    if (saleItems.length === 0) {
      toast({
        title: 'Atenção',
        description: 'Adicione pelo menos um produto',
        variant: 'destructive',
      })
      return
    }

    mutation.mutate({
      customer_id: selectedCustomer.id,
      origem: 'manual',
      metodo_pagamento: metodo_pagamento as any,
      observacoes: observacoes,
      items: saleItems,
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registrar Nova Venda</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Buscar Cliente */}
          <div className="space-y-2">
            <Label htmlFor="customer">Cliente *</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="customer"
                type="text"
                placeholder="Buscar por nome ou CPF..."
                value={customerSearch}
                onChange={(e) => {
                  setCustomerSearch(e.target.value)
                  setShowCustomerSuggestions(true)
                  if (!e.target.value) setSelectedCustomer(null)
                }}
                onFocus={() => setShowCustomerSuggestions(true)}
                className="pl-10"
                disabled={mutation.isPending}
              />
              {showCustomerSuggestions && customerSuggestions.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                  {customerSuggestions.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 border-b last:border-b-0"
                      onClick={() => {
                        setSelectedCustomer(customer)
                        setCustomerSearch(customer.nome_completo)
                        setShowCustomerSuggestions(false)
                      }}
                    >
                      <div className="font-medium">{customer.nome_completo}</div>
                      <div className="text-sm text-muted-foreground">
                        {customer.cpf 
                          ? `CPF: ${customer.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}`
                          : 'CPF não informado'
                        }
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedCustomer && (
              <div className="text-sm text-green-600">
                ✓ Cliente selecionado: {selectedCustomer.nome_completo}
              </div>
            )}
          </div>

          {/* Buscar Produto */}
          <div className="space-y-2">
            <Label htmlFor="product">Adicionar Produto</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="product"
                type="text"
                placeholder="Buscar produto por descrição ou EAN..."
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value)
                  setShowProductSuggestions(true)
                }}
                onFocus={() => setShowProductSuggestions(true)}
                className="pl-10"
                disabled={mutation.isPending}
              />
              {showProductSuggestions && productSuggestions.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                  {productSuggestions.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 border-b last:border-b-0"
                      onClick={() => addProduct(product)}
                    >
                      <div className="font-medium">{product.descricao}</div>
                      <div className="text-sm text-muted-foreground">
                        {product.ean && `EAN: ${product.ean} • `}
                        R$ {(product.preco_venda || 0).toFixed(2)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Lista de Itens */}
          {saleItems.length > 0 && (
            <div className="space-y-2">
              <Label>Itens da Venda</Label>
              <div className="border rounded-md overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left p-2 font-semibold text-sm">Produto</th>
                      <th className="text-center p-2 font-semibold text-sm w-24">Qtd</th>
                      <th className="text-right p-2 font-semibold text-sm w-28">Preço Unit.</th>
                      <th className="text-right p-2 font-semibold text-sm w-28">Total</th>
                      <th className="w-12"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {saleItems.map((item, index) => (
                      <tr key={index} className="border-t">
                        <td className="p-2 text-sm">{item.product_descricao}</td>
                        <td className="p-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateItemQuantity(index, Math.max(1, item.quantidade - 1))}
                              className="p-1 rounded-md border border-gray-300 hover:bg-gray-100 disabled:opacity-50"
                              disabled={mutation.isPending || item.quantidade <= 1}
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <Input
                              type="number"
                              min="1"
                              value={item.quantidade}
                              onChange={(e) => updateItemQuantity(index, parseInt(e.target.value) || 1)}
                              className="w-14 text-center"
                              disabled={mutation.isPending}
                            />
                            <button
                              type="button"
                              onClick={() => updateItemQuantity(index, item.quantidade + 1)}
                              className="p-1 rounded-md border border-gray-300 hover:bg-gray-100 disabled:opacity-50"
                              disabled={mutation.isPending}
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                        <td className="p-2 text-right text-sm">
                          R$ {item.preco_unitario.toFixed(2)}
                        </td>
                        <td className="p-2 text-right text-sm font-semibold">
                          R$ {item.preco_total.toFixed(2)}
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="text-red-600 hover:text-red-800"
                            disabled={mutation.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-primary/10 border-t-2 border-primary">
                    <tr>
                      <td colSpan={3} className="p-3 text-right font-bold text-lg">
                        TOTAL:
                      </td>
                      <td className="p-3 text-right font-bold text-xl text-primary">
                        R$ {valorTotal.toFixed(2)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Método de Pagamento */}
          <div className="space-y-2">
            <Label htmlFor="metodo_pagamento">Método de Pagamento</Label>
            <select
              id="metodo_pagamento"
              value={metodo_pagamento}
              onChange={(e) => setMetodoPagamento(e.target.value)}
              className="w-full px-3 py-2 border rounded-md"
              disabled={mutation.isPending}
            >
              <option value="dinheiro">Dinheiro</option>
              <option value="pix">PIX</option>
              <option value="debito">Cartão de Débito</option>
              <option value="credito">Cartão de Crédito</option>
              <option value="outros">Outros</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="observacoes">Observações</Label>
            <textarea
              id="observacoes"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="w-full px-3 py-2 border rounded-md min-h-[80px]"
              placeholder="Ex: Entrega agendada, cliente solicitou via WhatsApp..."
              disabled={mutation.isPending}
            />
          </div>

          {/* Botão Submit */}
          <Button
            type="submit"
            className="w-full"
            disabled={mutation.isPending || !selectedCustomer || saleItems.length === 0}
          >
            {mutation.isPending ? 'Registrando...' : 'Finalizar Venda'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
