'use client'

import { Sidebar } from '@/components/dashboard/sidebar'
import { Header } from '@/components/dashboard/header'

interface DashboardClientWrapperProps {
  user: any
  children: React.ReactNode
}

export function DashboardClientWrapper({
  user,
  children,
}: DashboardClientWrapperProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header user={user} />
        <main className="flex-1 overflow-y-auto p-6" style={{ background: 'linear-gradient(135deg, #3c45dc 0%, #05d2dc 100%)' }}>
          {children}
        </main>
      </div>
    </div>
  )
}
