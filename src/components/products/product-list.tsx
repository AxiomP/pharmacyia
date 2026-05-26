'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useDebounce } from 'use-debounce'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/loading'
import { PRODUCT_CATEGORIES, type ProductCategory } from '@/lib/constants/categories'
import { Search, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EditProductModal } from './edit-product-modal'
import { DeleteConfirmationDialog } from '@/components/ui/delete-confirmation-dialog'
import { useToast } from '@/hooks/use-toast'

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
  created_at: string
}

export function ProductList() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // O debouncedValue só muda após 300ms de inatividade no teclado
  const [debouncedSearchTerm] = useDebounce(searchTerm, 300)

  const { data, isLoading, error } = useQuery({
    // A chave da query depende do valor debounced
    queryKey: ['products', debouncedSearchTerm],
    queryFn: async () => {
      // Fazemos a busca direto na API com o termo de pesquisa
      // Mesmo que o item seja o nº 33.000, o banco vai encontrá-lo
      const response = await fetch(
        `/api/products?search=${encodeURIComponent(debouncedSearchTerm)}`
      )
      
      if (!response.ok) throw new Error('Erro ao carregar produtos')
      
      const result = await response.json()
      return result.products as Product[]
    },
    // Mantém os dados antigos na tela enquanto carrega os novos (evita flickering)
    placeholderData: (previousData) => previousData,
  })


  // Filtrar produtos de forma INSENSÍVEL a maiúsculas/minúsculas
  /*const filteredProducts = data?.filter((product) => {
    const search = searchTerm.toLowerCase().trim() // Termo em minúsculo e sem espaços sobrando

    // Comparamos tudo convertendo para minúsculo (.toLowerCase())
    return (
      (product.descricao?.toLowerCase() || "").includes(search) ||
      (product.ean?.toLowerCase() || "").includes(search) ||
      (product.categoria?.toLowerCase() || "").includes(search) ||
      (product.subcategoria?.toLowerCase() || "").includes(search)
    )
  })*/

  // Agora não filtramos mais no frontend! O 'data' já vem filtrado do banco.
  const filteredProducts = data || []

  const formatPrice = (price: number | null) => {
    if (!price) return '-'
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(price)
  }

  const formatDosage = (product: Product) => {
    const parts = []
    if (product.dosagem_ml) {
      parts.push(`${product.dosagem_ml}${product.dosagem_unidade || 'ml'}`)
    }
    if (product.quantidade_comprimidos) {
      parts.push(`${product.quantidade_comprimidos} comp.`)
    }
    return parts.length > 0 ? parts.join(' • ') : '-'
  }

  const handleEditClick = (product: Product) => {
    setSelectedProduct(product)
    setIsEditModalOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/products/${deleteTarget.id}`, { method: 'DELETE' })
      if (response.ok) {
        toast({ title: 'Produto excluído com sucesso' })
        queryClient.invalidateQueries({ queryKey: ['products'] })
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

  const renderCategory = (categoria: string | null, subcategoria: string | null) => {
    if (!categoria) return <span className="text-muted-foreground">-</span>

    const categoryInfo = PRODUCT_CATEGORIES[categoria as ProductCategory]
    if (!categoryInfo) return <span className="text-muted-foreground">{categoria}</span>

    return (
      <div className="space-y-1">
        <span
          className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${categoryInfo.color}`}
        >
          {categoria}
        </span>
        {subcategoria && (
          <span className="text-xs text-muted-foreground block">{subcategoria}</span>
        )}
      </div>
    )
  }

  if (isLoading && searchTerm === '') { // Só mostra o loading total na primeira carga
    return (
      <Card>
        <CardHeader>
          <CardTitle>Produtos Cadastrados</CardTitle>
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
          <CardTitle>Produtos Cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive">Erro ao carregar produtos. Tente novamente.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>Produtos Cadastrados</CardTitle>
        <div className="relative mt-4">
          {/* Se estiver carregando a busca, mostra o Spinner no lugar da Lupa */}
          {isLoading ? (
            <Spinner className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-blue-500" />
          ) : (
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          )}
          <Input
            type="text"
            placeholder="Buscar por descrição, EAN, categoria..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </CardHeader>
      <CardContent className="flex-1 min-h-0">
        {!filteredProducts || filteredProducts.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nenhum produto encontrado.
          </p>
        ) : (
          <div className="rounded-md border overflow-hidden flex flex-col">
            <div className="max-h-[500px] overflow-y-auto overflow-x-auto relative">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-white shadow-sm z-10">
                  <tr className="border-b bg-slate-50">
                    <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider">EAN</th>
                    <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider">Descrição</th>
                    <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider">Categoria</th>
                    <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider">Dosagem</th>
                    <th className="text-left p-3 font-semibold text-xs uppercase tracking-wider">Preço</th>
                    <th className="text-center p-3 font-semibold text-xs uppercase tracking-wider">Uso Contínuo</th>
                    <th className="text-center p-3 font-semibold text-xs uppercase tracking-wider">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-3 font-mono text-xs">{product.ean || '-'}</td>
                      <td className="p-3 text-sm max-w-[200px] lg:max-w-xs truncate" title={product.descricao}>
                        {product.descricao}
                      </td>
                      <td className="p-3">
                        {renderCategory(product.categoria, product.subcategoria)}
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">{formatDosage(product)}</td>
                      <td className="p-3 font-medium text-sm text-green-700">{formatPrice(product.preco_venda)}</td>
                      <td className="p-3 text-center">
                        {product.uso_continuo ? (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 border border-blue-200">
                            Sim
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-[10px]">-</span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditClick(product)}
                            title="Editar produto"
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(product)}
                            title="Excluir produto"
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
          </div>
        )}
        <div className="mt-4 flex justify-between items-center text-[10px] text-muted-foreground uppercase tracking-widest font-bold">
          <span>Mostrando {filteredProducts?.length || 0} itens</span>
          {filteredProducts && filteredProducts.length > 5 && (
            <span>Role para ver mais ↓</span>
          )}
        </div>
      </CardContent>

      <EditProductModal
        product={selectedProduct}
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
      />

      <DeleteConfirmationDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Excluir produto"
        description={`Tem certeza que deseja excluir o produto "${deleteTarget?.descricao}"? Esta ação não pode ser desfeita.`}
        onConfirm={handleDeleteConfirm}
        isDeleting={isDeleting}
      />
    </Card>
  )
}