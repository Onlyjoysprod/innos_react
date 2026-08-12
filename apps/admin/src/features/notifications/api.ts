import { useV1NotificationsUnreadCountRetrieve } from '@innos/api'

// unread_count/mark_all_read now have a real @extend_schema (backend relay,
// 2026-08-12) — {count: number}/{updated: number} instead of the earlier
// wrongly-inferred `Notification`, so this hits the dedicated endpoint
// directly instead of deriving it from a filtered list.
export function useUnreadNotificationsCount(enabled: boolean) {
  const query = useV1NotificationsUnreadCountRetrieve({ query: { enabled } })
  return query.data?.count ?? 0
}
