'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  MessageSquare,
  BarChart3,
  Settings,
  LogOut,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const menuItems = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Clientes',
    href: '/dashboard/clientes',
    icon: Users,
  },
  {
    title: 'Produtos',
    href: '/dashboard/produtos',
    icon: Package,
  },
  {
    title: 'Vendas',
    href: '/dashboard/vendas',
    icon: ShoppingCart,
  },
  {
    title: 'WhatsApp',
    href: '/dashboard/whatsapp',
    icon: MessageSquare,
  },
  /*{
    title: 'Relatórios',
    href: '/dashboard/relatorios',
    icon: BarChart3,
  },*/
  {
    title: 'Configurações',
    href: '/dashboard/configuracoes',
    icon: Settings,
  },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [isExpanded, setIsExpanded] = useState(false)

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    window.location.href = '/login'
  }

  return (
    <div
      className={cn(
        "flex h-full flex-col bg-white border-r border-gray-200 transition-all duration-300",
        isExpanded ? "w-64" : "w-16"
      )}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-gray-200 px-3 justify-center">
        <Link href="/dashboard" className="flex items-center space-x-2">
          <Image
            src="/images/logo.png"
            alt="Pharmacy.IA"
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg object-contain"
          />
          {isExpanded && (
            <span className="text-xl font-bold text-primary whitespace-nowrap">Pharmacy.IA</span>
          )}
        </Link>
      </div>

      {/* Menu */}
      <nav className="flex-1 space-y-1 px-2 py-4">
        {menuItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href

          return (
            <Link
              key={item.href}
              href={item.href}
              title={!isExpanded ? item.title : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-white'
                  : 'text-gray-700 hover:bg-gray-100',
                !isExpanded && 'justify-center'
              )}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              {isExpanded && <span className="whitespace-nowrap">{item.title}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="border-t border-gray-200 p-2">
        <button
          onClick={handleLogout}
          title={!isExpanded ? 'Sair' : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors w-full",
            !isExpanded && 'justify-center'
          )}
        >
          <LogOut className="h-5 w-5 flex-shrink-0" />
          {isExpanded && <span className="whitespace-nowrap">Sair</span>}
        </button>
      </div>
    </div>
  )
}
