'use client'

import { useState, useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { productSchema, type ProductFormData } from '@/lib/validations/product'
import { CATEGORY_OPTIONS } from '@/lib/constants/categories'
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

interface Product {
  id: string
  ean: string | null
  descricao: string
  categoria: string | null
  subcategoria: string | null
  quantidade_comprimidos: number | null
  dosagem_ml: number | null
  dosagem_unidade: string | null
  uso_continuo: boolean
  preco_venda: number | null
  preco_custo: number | null
  ativo: boolean
}

interface EditProductModalProps {
  product: Product | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function EditProductModal({
  product,
  open,
  onOpenChange,
  onSuccess,
}: EditProductModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      uso_continuo: false,
      ativo: true,
    },
  })

  // Preencher o formulário com os dados do produto quando abrir
  useEffect(() => {
    if (product && open) {
      reset({
        ean: product.ean || '',
        descricao: product.descricao,
        categoria: (product.categoria as 'RX' | 'GX' | 'HB' | 'SIMILAR') || '',
        subcategoria: product.subcategoria || '',
        quantidade_comprimidos: product.quantidade_comprimidos || undefined,
        dosagem_ml: product.dosagem_ml || undefined,
        dosagem_unidade: product.dosagem_unidade || '',
        uso_continuo: product.uso_continuo,
        preco_venda: product.preco_venda || undefined,
        preco_custo: product.preco_custo || undefined,
        ativo: product.ativo,
      })
    }
  }, [product, open, reset])

  const onSubmit = async (data: ProductFormData) => {
    if (!product) return

    setIsSubmitting(true)
    try {
      // Converter valores de string para número quando necessário
      const formattedData = {
        ...data,
        quantidade_comprimidos: data.quantidade_comprimidos
          ? Number(data.quantidade_comprimidos)
          : undefined,
        dosagem_ml: data.dosagem_ml ? Number(data.dosagem_ml) : undefined,
        preco_venda: data.preco_venda ? Number(data.preco_venda) : undefined,
        preco_custo: data.preco_custo ? Number(data.preco_custo) : undefined,
      }

      const response = await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formattedData),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao atualizar produto')
      }

      // Invalidar cache para atualizar a lista
      queryClient.invalidateQueries({ queryKey: ['products'] })

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(error)
      alert(
        error instanceof Error ? error.message : 'Erro ao atualizar produto. Tente novamente.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Produto</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Informações Básicas */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg border-b pb-2">Informações Básicas</h3>

            <div className="grid gap-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_ean">Código de barras</Label>
                  <Input
                    id="edit_ean"
                    placeholder="EAN"
                    {...register('ean')}
                    className={errors.ean ? 'border-destructive' : ''}
                  />
                  {errors.ean && (
                    <p className="text-sm text-destructive">{errors.ean.message}</p>
                  )}
                </div>

                <div className="md:col-span-3 space-y-2">
                  <Label htmlFor="edit_descricao">Descrição do Produto *</Label>
                  <Input
                    id="edit_descricao"
                    placeholder="Ex: Dipirona Sódica 500mg com 10 comprimidos"
                    {...register('descricao')}
                    className={errors.descricao ? 'border-destructive' : ''}
                  />
                  {errors.descricao && (
                    <p className="text-sm text-destructive">{errors.descricao.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_categoria">Categoria</Label>
                  <select
                    id="edit_categoria"
                    {...register('categoria')}
                    className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                      errors.categoria ? 'border-destructive' : ''
                    }`}
                  >
                    <option value="">Selecione uma categoria</option>
                    {CATEGORY_OPTIONS.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  {errors.categoria && (
                    <p className="text-sm text-destructive">{errors.categoria.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_subcategoria">Subcategoria</Label>
                  <Input
                    id="edit_subcategoria"
                    placeholder="Ex: Analgésicos"
                    {...register('subcategoria')}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Informações Farmacêuticas */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg border-b pb-2">Informações Farmacêuticas</h3>

            <div className="grid gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_quantidade_comprimidos">Quantidade de Comprimidos</Label>
                  <Input
                    id="edit_quantidade_comprimidos"
                    type="number"
                    placeholder="gramas"
                    {...register('quantidade_comprimidos', { valueAsNumber: true })}
                    className={errors.quantidade_comprimidos ? 'border-destructive' : ''}
                  />
                  {errors.quantidade_comprimidos && (
                    <p className="text-sm text-destructive">
                      {errors.quantidade_comprimidos.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_dosagem_ml">Dosagem (Para Líquidos)</Label>
                  <Input
                    id="edit_dosagem_ml"
                    type="number"
                    step="0.01"
                    placeholder="ml/mcg"
                    {...register('dosagem_ml', { valueAsNumber: true })}
                    className={errors.dosagem_ml ? 'border-destructive' : ''}
                  />
                  {errors.dosagem_ml && (
                    <p className="text-sm text-destructive">{errors.dosagem_ml.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_dosagem_unidade">Estoque</Label>
                  <Input
                    id="edit_dosagem_unidade"
                    placeholder="Estoque"
                    maxLength={10}
                    {...register('dosagem_unidade')}
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="edit_uso_continuo"
                  {...register('uso_continuo')}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="edit_uso_continuo" className="cursor-pointer">
                  Uso contínuo (medicamento de uso regular)
                </Label>
              </div>
            </div>
          </div>

          {/* Precificação */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg border-b pb-2">Precificação</h3>

            <div className="grid gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_preco_custo">Preço de Custo (R$)</Label>
                  <Input
                    id="edit_preco_custo"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    {...register('preco_custo', { valueAsNumber: true })}
                    className={errors.preco_custo ? 'border-destructive' : ''}
                  />
                  {errors.preco_custo && (
                    <p className="text-sm text-destructive">{errors.preco_custo.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_preco_venda">Preço de Venda (R$)</Label>
                  <Input
                    id="edit_preco_venda"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    {...register('preco_venda', { valueAsNumber: true })}
                    className={errors.preco_venda ? 'border-destructive' : ''}
                  />
                  {errors.preco_venda && (
                    <p className="text-sm text-destructive">{errors.preco_venda.message}</p>
                  )}
                </div>
              </div>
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
