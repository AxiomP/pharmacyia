'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Users,
  Package,
  ShoppingCart,
  TrendingUp,
  MessageSquare,
  AlertCircle,
  Clock,
  DollarSign,
  UserPlus,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/loading'
import Link from 'next/link'
import { formatDistance } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { parseDBDate } from '@/lib/date-utils'
import { RepurchaseAlerts } from '@/components/dashboard/repurchase-alerts'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'

interface Metrics {
  totalClientes: number
  totalProdutos: number
  vendasMes: {
    quantidade: number
    valorTotal: number
  }
  ticketMedio: number
  taxaRecompra: number
}

interface Activity {
  tipo: 'venda' | 'cliente' | 'produto'
  descricao: string
  data: string
  valor?: number
}

interface SalesTrendData {
  dia: string
  valor: number
}

interface TopProduct {
  product_id: string
  descricao: string
  quantidade_vendida: number
  valor_total: number
}

interface PaymentMethod {
  name: string
  value: number
  color: string
}

interface CustomerGrowthData {
  mes: string
  clientes: number
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [salesTrend, setSalesTrend] = useState<SalesTrendData[]>([])
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [customerGrowth, setCustomerGrowth] = useState<CustomerGrowthData[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      try {
        // Buscar métricas
        const metricsRes = await fetch('/api/dashboard/metrics')
        if (metricsRes.ok) {
          const data = await metricsRes.json()
          setMetrics(data)
        }

        // Buscar atividades
        const activitiesRes = await fetch('/api/dashboard/recent-activity')
        if (activitiesRes.ok) {
          const data = await activitiesRes.json()
          setActivities(data.activities || [])
        }

        // Buscar tendência de vendas
        const salesTrendRes = await fetch('/api/dashboard/sales-trend')
        if (salesTrendRes.ok) {
          const data = await salesTrendRes.json()
          setSalesTrend(data.salesTrend || [])
        }

        // Buscar produtos mais vendidos
        const topProductsRes = await fetch('/api/dashboard/top-products')
        if (topProductsRes.ok) {
          const data = await topProductsRes.json()
          setTopProducts(data.topProducts || [])
        }

        // Buscar métodos de pagamento
        const paymentMethodsRes = await fetch('/api/dashboard/payment-methods')
        if (paymentMethodsRes.ok) {
          const data = await paymentMethodsRes.json()
          setPaymentMethods(data.paymentMethods || [])
        }

        // Buscar crescimento de clientes
        const customerGrowthRes = await fetch('/api/dashboard/customer-growth')
        if (customerGrowthRes.ok) {
          const data = await customerGrowthRes.json()
          setCustomerGrowth(data.customerGrowth || [])
        }
      } catch (error) {
        console.error('Erro ao buscar dados do dashboard:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value)
  }

  const getActivityIcon = (tipo: string) => {
    switch (tipo) {
      case 'venda':
        return <ShoppingCart className="h-4 w-4 text-green-600" />
      case 'cliente':
        return <UserPlus className="h-4 w-4 text-blue-600" />
      case 'produto':
        return <Package className="h-4 w-4 text-purple-600" />
      default:
        return <AlertCircle className="h-4 w-4 text-gray-600" />
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome Message */}
      <div>
        <h1 className="text-3xl font-bold text-white">
          Bem-vindo ao Dashboard!
        </h1>
        <p className="text-white mt-1">
          Aqui está um resumo do que está acontecendo na sua farmácia
        </p>
      </div>

      {/* Metrics Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Clientes"
          value={loading ? '...' : String(metrics?.totalClientes || 0)}
          icon={Users}
          href="/dashboard/clientes"
          loading={loading}
        />
        <MetricCard
          title="Produtos"
          value={loading ? '...' : String(metrics?.totalProdutos || 0)}
          icon={Package}
          href="/dashboard/produtos"
          loading={loading}
        />
        <MetricCard
          title="Vendas do Mês"
          value={loading ? '...' : formatCurrency(metrics?.vendasMes.valorTotal || 0)}
          subtitle={
            !loading && metrics
              ? `${metrics.vendasMes.quantidade} ${metrics.vendasMes.quantidade === 1 ? 'venda' : 'vendas'}`
              : undefined
          }
          icon={ShoppingCart}
          href="/dashboard/vendas"
          loading={loading}
        />
        <MetricCard
          title="Taxa de Recompra"
          value={loading ? '...' : `${metrics?.taxaRecompra.toFixed(1) || 0}%`}
          subtitle={
            !loading && metrics
              ? `Ticket Médio: ${formatCurrency(metrics.ticketMedio)}`
              : undefined
          }
          icon={TrendingUp}
          href="/dashboard/relatorios"
          loading={loading}
        />
      </div>

      {/* Repurchase Alerts - IA Suggestions */}
      <RepurchaseAlerts />

      {/* Quick Actions */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              WhatsApp
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div>
              <p className="text-sm text-gray-600 mb-4">
                Conecte seu WhatsApp para começar a atender clientes com IA
              </p>
              <Button asChild className="w-full" disabled>
                <Link href="/dashboard/whatsapp">
                  Conectar WhatsApp
                </Link>
              </Button>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Em breve disponível
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Primeiros Passos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Cadastrar produtos</span>
                <Button asChild size="sm">
                  <Link href="/dashboard/produtos">
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Link>
                </Button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Cadastrar clientes</span>
                <Button asChild size="sm">
                  <Link href="/dashboard/clientes">
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Link>
                </Button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Registrar vendas</span>
                <Button asChild size="sm">
                  <Link href="/dashboard/vendas">
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Sales Trend - Line Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Vendas dos Últimos 7 Dias
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : salesTrend.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>Sem dados de vendas</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={salesTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="dia" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(value) => `R$${value}`} />
                  <Tooltip
                    formatter={(value: number) => [
                      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value),
                      'Vendas'
                    ]}
                  />
                  <Line type="monotone" dataKey="valor" stroke="#3B82F6" strokeWidth={2} dot={{ fill: '#3B82F6' }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top Products - Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Produtos Mais Vendidos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : topProducts.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>Sem dados de produtos</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={topProducts.slice(0, 5)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="descricao"
                    fontSize={10}
                    width={100}
                    tickFormatter={(value) => value.length > 15 ? value.substring(0, 15) + '...' : value}
                  />
                  <Tooltip
                    formatter={(value: number) => [value, 'Quantidade']}
                  />
                  <Bar dataKey="quantidade_vendida" fill="#10B981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Payment Methods - Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Métodos de Pagamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : paymentMethods.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>Sem dados de pagamentos</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={paymentMethods}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {paymentMethods.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [
                      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value),
                      'Valor'
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Customer Growth - Line Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Crescimento de Clientes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : customerGrowth.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>Sem dados de clientes</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={customerGrowth}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mes" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip
                    formatter={(value: number) => [value, 'Novos Clientes']}
                  />
                  <Line type="monotone" dataKey="clientes" stroke="#8B5CF6" strokeWidth={2} dot={{ fill: '#8B5CF6' }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="flex flex-col">
        <CardHeader>
          <CardTitle>Atividade Recente</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : activities.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>Nenhuma atividade recente</p>
              <p className="text-sm mt-2">
                Comece cadastrando produtos e clientes para ver atividades aqui
              </p>
            </div>
          ) : (
            /* VIEW-PORT: Altura fixa e scroll interno */
            <div className="max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              <div className="space-y-3">
                {activities.map((activity, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-100"
                  >
                    <div className="mt-0.5">{getActivityIcon(activity.tipo)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {activity.descricao}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock className="h-3 w-3 text-gray-400" />
                        <p className="text-xs text-gray-500">
                          {formatDistance(parseDBDate(activity.data), new Date(), {
                            addSuffix: true,
                            locale: ptBR,
                          })}
                        </p>
                      </div>
                    </div>
                    {activity.valor !== undefined && (
                      <div className="flex items-center gap-1 text-sm font-semibold text-green-600 shrink-0">
                        <DollarSign className="h-4 w-4" />
                        {formatCurrency(activity.valor)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {/* Rodapé informativo opcional */}
          {activities.length > 0 && (
            <div className="mt-4 pt-2 border-t text-center">
              <p className="text-[10px] text-gray-400 uppercase tracking-tighter">
                Role para ver o histórico completo
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  href,
  loading,
}: {
  title: string
  value: string
  subtitle?: string
  icon: React.ElementType
  href: string
  loading?: boolean
}) {
  return (
    <Link href={href}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-32">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base font-semibold text-gray-600">
            {title}
          </CardTitle>
          <Icon className="h-6 w-6 text-gray-400" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">
            {loading ? (
              <div className="h-8 w-20 bg-gray-200 animate-pulse rounded" />
            ) : (
              value
            )}
          </div>
          {subtitle && !loading && (
            <p className="text-xs text-gray-500 mt-1 text-right">{subtitle}</p>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}
