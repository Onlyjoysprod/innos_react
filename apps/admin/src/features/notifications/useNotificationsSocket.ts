import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../auth/store'
import { useActAsStore } from '../superuser/store'

// notifications/consumers.py pushes the raw NotificationSerializer payload
// with no envelope on every new notification for the connected user — we
// don't need to parse it here, just invalidate the queries that read it.
// Auth is via JWT in the query string (notifications/middleware.py) since a
// browser WebSocket handshake can't carry a custom Authorization header —
// act_as travels the same way for the same reason (mirrors the REST
// X-Act-As-User header, backend relay 2026-08-12).
function wsUrl(accessToken: string, actAsUserId: number | null): string {
  const httpBase: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
  const wsBase = httpBase.replace(/^http/, 'ws')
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
