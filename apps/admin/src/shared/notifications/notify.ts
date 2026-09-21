import { Notifications, notifications as mantineNotifications, type NotificationData } from '@mantine/notifications'
import { useNotificationHistoryStore } from './notificationHistoryStore'

// Прямая замена для '@mantine/notifications' — тот же API show/hide/update/
// clean, но show() также архивирует тост в персистентную локальную историю
// последних 50 (см. notificationHistoryStore) и пульсирует иконку колокольчика
// в шапке, как только тост реально закрывается. Все места вызова в приложении
// импортируют `notifications`/`Notifications` из этого модуля вместо пакета
// Mantine напрямую, так что ни одному месту вызова не нужно менять свой код.
export { Notifications }

export const notifications = {
  ...mantineNotifications,
  show: (data: NotificationData): string => {
    // Настоящий тост — это важная, видимая пользователю часть — показываем его первым,
    // чтобы вызывающий код, полагающийся на «уведомить, затем сделать следующее»
    // (закрыть модалку, перезапросить данные, перейти) в том же обработчике, никогда
    // не зависел от шага архивирования ниже. Этот шаг — чисто локальный учёт, обёрнутый
    // так, что ничто в нём — ни сейчас, ни после будущих изменений — не может выбросить
    // исключение обратно в этот вызов и прервать то, что делает вызывающий код дальше
    // (см. инцидент с crypto.randomUUID, который это заменило: API, доступный только
    // в безопасном контексте, использовался для чисто локального id, что вызывало
    // исключение и незаметно проглатывало каждую цепочку onClose()/обновление состояния
    // после notifications.show() на любом обычном HTTP-деплое).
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
        // Best-effort — потеря одной записи истории допустима, а поломка
        // собственной обработки успеха вызывающим кодом — нет.
      }
    }

    return id
  },
}
