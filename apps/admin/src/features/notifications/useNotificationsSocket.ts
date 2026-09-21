import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { API_BASE_URL } from '../../app/apiBaseUrl'
import { useAuthStore } from '../auth/store'
import { useActAsStore } from '../superuser/store'

// notifications/consumers.py отправляет сырой payload NotificationSerializer
// без обёртки на каждое новое уведомление для подключённого пользователя — нам
// не нужно парсить его здесь, достаточно инвалидировать запросы, которые его читают.
// Аутентификация через JWT в query string (notifications/middleware.py), так как
// handshake браузерного WebSocket не может нести кастомный заголовок Authorization —
// act_as передаётся так же по той же причине (зеркалирует REST-заголовок
// X-Act-As-User, backend relay 2026-08-12).
function wsUrl(accessToken: string, actAsUserId: number | null): string {
  const wsBase = API_BASE_URL.replace(/^http/, 'ws')
  const params = new URLSearchParams({ token: accessToken })
  if (actAsUserId) params.set('act_as', String(actAsUserId))
  return `${wsBase}/ws/notifications/?${params.toString()}`
}

const RECONNECT_DELAY_MS = 3000

export function useNotificationsSocket(enabled: boolean) {
  const accessToken = useAuthStore((state) => state.accessToken)
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled || !accessToken) return

    let socket: WebSocket | null = null
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null
    let stopped = false

    const invalidate = () => {
      queryClient.invalidateQueries({
        predicate: (query) =>
          typeof query.queryKey[0] === 'string' && query.queryKey[0].includes('/notifications/'),
      })
    }

    const connect = () => {
      if (stopped) return
      socket = new WebSocket(wsUrl(accessToken, actAsUserId))
      socket.onmessage = invalidate
      socket.onclose = () => {
        if (!stopped) reconnectTimeout = setTimeout(connect, RECONNECT_DELAY_MS)
      }
      socket.onerror = () => socket?.close()
    }

    connect()

    return () => {
      stopped = true
      if (reconnectTimeout) clearTimeout(reconnectTimeout)
      socket?.close()
    }
  }, [enabled, accessToken, actAsUserId, queryClient])
}
