'use client'

import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { parseDBDate } from '@/lib/date-utils'
import { X, Check, ShoppingCart, Package, MessageSquare, Bell as BellIcon } from 'lucide-react'
import { Notification } from '@/hooks/use-notifications'
import Link from 'next/link'

interface NotificationsDropdownProps {
  notifications: Notification[]
  isLoading: boolean
  onMarkAsRead: (id: string) => void
  onDelete: (id: string) => void
  onClose: () => void
}

const notificationIcons = {
  repurchase_alert: Package,
  whatsapp_message: MessageSquare,
  sale: ShoppingCart,
  import: Package,
  system: BellIcon,
}

const notificationColors = {
  repurchase_alert: 'text-blue-600 bg-blue-100',
  whatsapp_message: 'text-green-600 bg-green-100',
  sale: 'text-purple-600 bg-purple-100',
  import: 'text-orange-600 bg-orange-100',
  system: 'text-gray-600 bg-gray-100',
}

export function NotificationsDropdown({
  notifications,
  isLoading,
  onMarkAsRead,
  onDelete,
  onClose,
}: NotificationsDropdownProps) {
  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read) {
      onMarkAsRead(notification.id)
    }
    if (notification.link) {
      onClose()
    }
  }

  return (
    <div className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-[600px] overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">Notificações</h3>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Content */}
      <div className="overflow-y-auto flex-1">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-pharmacy-blue"></div>
            <p className="mt-2">Carregando...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <BellIcon className="h-12 w-12 mx-auto mb-2 text-gray-300" />
            <p>Nenhuma notificação</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {notifications.map((notification) => {
              const Icon = notificationIcons[notification.type]
              const colorClasses = notificationColors[notification.type]

              const content = (
                <div
                  className={`p-4 hover:bg-gray-50 transition-colors cursor-pointer ${
                    !notification.read ? 'bg-blue-50/50' : ''
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex gap-3">
                    {/* Icon */}
                    <div className={`flex-shrink-0 ${colorClasses} rounded-full p-2`}>
                      <Icon className="h-5 w-5" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-gray-900 text-sm">{notification.title}</p>
                        {!notification.read && (
                          <span className="flex-shrink-0 inline-block w-2 h-2 bg-blue-600 rounded-full mt-1"></span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-xs text-gray-400 mt-2">
                        {formatDistanceToNow(parseDBDate(notification.created_at), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-1">
                      {!notification.read && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onMarkAsRead(notification.id)
                          }}
                          className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                          title="Marcar como lida"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onDelete(notification.id)
                        }}
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                        title="Excluir"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )

              if (notification.link) {
                return (
                  <Link href={notification.link} key={notification.id}>
                    {content}
                  </Link>
                )
              }

              return <div key={notification.id}>{content}</div>
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="px-4 py-3 border-t border-gray-200 text-center">
          <button
            onClick={onClose}
            className="text-sm text-pharmacy-blue hover:text-pharmacy-blue/80 font-medium transition-colors"
          >
            Fechar
          </button>
        </div>
      )}
    </div>
  )
}
