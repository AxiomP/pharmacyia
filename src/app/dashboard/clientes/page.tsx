'use client'

import { useState } from 'react'
import { CustomerForm } from '@/components/customers/customer-form'
import { CustomerList } from '@/components/customers/customer-list'
import { ImportCustomersModal } from '@/components/customers/import-customers-modal'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Upload } from 'lucide-react'

export default function ClientesPage() {
  const queryClient = useQueryClient()
  const [importModalOpen, setImportModalOpen] = useState(false)

  const handleCustomerCreated = () => {
    // Recarregar a lista de clientes após criar um novo
    queryClient.invalidateQueries({ queryKey: ['customers'] })
  }

  const handleImportSuccess = () => {
    // Recarregar a lista após importação bem-sucedida
    queryClient.invalidateQueries({ queryKey: ['customers'] })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Cadastro de Clientes</h1>
          <p className="text-white mt-1">
            Gerencie os clientes da sua farmácia
          </p>
        </div>
        <Button onClick={() => setImportModalOpen(true)} variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          Importar CSV
        </Button>
      </div>

      <div className="grid gap-6">
        <CustomerForm onSuccess={handleCustomerCreated} />
        <CustomerList />
      </div>

      <ImportCustomersModal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        onSuccess={handleImportSuccess}
      />
    </div>
  )
}
