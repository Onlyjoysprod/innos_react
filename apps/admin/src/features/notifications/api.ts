import { useV1NotificationsUnreadCountRetrieve } from '@innos/api'

// unread_count/mark_all_read теперь имеют настоящий @extend_schema (relay на
// backend, 2026-08-12) — {count: number}/{updated: number} вместо прежнего
// ошибочно выведенного `Notification`, поэтому здесь используется выделенный
// endpoint напрямую, а не вычисление из отфильтрованного списка.
export function useUnreadNotificationsCount(enabled: boolean) {
  const query = useV1NotificationsUnreadCountRetrieve({ query: { enabled } })
  return query.data?.count ?? 0
}
