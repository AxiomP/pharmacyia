'use client'

import { useState } from 'react'
import { ProductForm } from '@/components/products/product-form'
import { ProductList } from '@/components/products/product-list'
import { ImportProductsModal } from '@/components/products/import-products-modal'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Upload } from 'lucide-react'

export default function ProdutosPage() {
  const queryClient = useQueryClient()
  const [importModalOpen, setImportModalOpen] = useState(false)

  const handleProductCreated = () => {
    queryClient.invalidateQueries({ queryKey: ['products'] })
  }

  const handleImportSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['products'] })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Gestão de Produtos</h1>
          <p className="text-white mt-1">
            Gerencie o catálogo de produtos da sua farmácia
          </p>
        </div>
        <Button onClick={() => setImportModalOpen(true)} variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          Importar CSV
        </Button>
      </div>

      <div className="grid gap-6">
        <ProductForm onSuccess={handleProductCreated} />
        <ProductList />
      </div>

      <ImportProductsModal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        onSuccess={handleImportSuccess}
      />
    </div>
  )
}
