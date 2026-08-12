import { Notifications, notifications as mantineNotifications, type NotificationData } from '@mantine/notifications'
import { useNotificationHistoryStore } from './notificationHistoryStore'

// Drop-in replacement for '@mantine/notifications' — same show/hide/update/
// clean API, but show() also archives the toast into a persisted last-50
// local history (see notificationHistoryStore) and pulses the header bell
// icon once the toast actually closes. Every call site in the app imports
// `notifications`/`Notifications` from this module instead of the Mantine
// package directly, so no call site needs to change its own code.
export { Notifications }

export const notifications = {
  ...mantineNotifications,
  show: (data: NotificationData): string => {
    // The real toast is the important, user-visible part — show it first, so
    // callers relying on "notify then do the next thing" (close a modal,
    // refetch, navigate) in the same handler are never at the mercy of the
    // archiving step below. That step is local bookkeeping only, wrapped so
    // nothing it does — now or after a future change — can ever throw back
    // into this call and abort whatever the caller does next (see the
    // crypto.randomUUID incident this replaced: a secure-context-only API
    // used for a purely local id, which threw and silently swallowed every
    // onClose()/state-update chained after notifications.show() on any
    // plain-HTTP deploy).
    const id = mantineNotifications.show({
      ...data,
      onClose: (props) => {
        useNotificationHistoryStore.getState().triggerPulse()
        data.onClose?.(props)
      },
    })

    if (typeof data.message === 'string') {
      try {
        useNotificationHistoryStore.getState().add({
          message: data.message,
          title: typeof data.title === 'string' ? data.title : undefined,
          color: typeof data.color === 'string' ? data.color : undefined,
        })
      } catch {
        // Best-effort — losing one history entry is fine, breaking the
        // caller's own success handling is not.
      }
    }

    return id
  },
}
