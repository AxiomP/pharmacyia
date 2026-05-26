import { SaleForm } from '@/components/sales/sale-form'
import { SaleList } from '@/components/sales/sale-list'

export default function VendasPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Vendas</h1>
        <p className="text-white mt-1">
          Registre vendas e acompanhe o histórico de transações
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Formulário de Registro */}
        <div>
          <SaleForm />
        </div>

        {/* Lista de Vendas */}
        <div>
          <SaleList />
        </div>
      </div>
    </div>
  )
}
