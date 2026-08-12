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
    if (typeof data.message === 'string') {
      useNotificationHistoryStore.getState().add({
        message: data.message,
        title: typeof data.title === 'string' ? data.title : undefined,
        color: typeof data.color === 'string' ? data.color : undefined,
      })
    }
    return mantineNotifications.show({
      ...data,
      onClose: (props) => {
        useNotificationHistoryStore.getState().triggerPulse()
        data.onClose?.(props)
      },
    })
  },
}
