import { CategoryEnum, EventTypeEnum, type Notification } from '@innos/api'

// `data` — намеренно нетипизированный JSON-payload (см. собственный докстринг
// Notification.data) — его форма зависит от event_type, например {booking_id, unit_id}
// для событий бронирования, {payment_id, booking_id} для платежа сервисного сбора,
// {payment_id} только для подписки/баланса (не привязано к бронированию). Чтение
// известных ключей отсюда — именно то, для чего это спроектировал backend, а не обходной путь схемы.
function bookingIdFromData(notification: Notification): number | undefined {
  const data = notification.data as Record<string, unknown> | null | undefined
  return typeof data?.booking_id === 'number' ? data.booking_id : undefined
}

// Возвращает undefined, когда некуда разумно отправить пользователя — например,
// будущая category/event_type уведомления, которую эта сборка ещё не умеет
// маршрутизировать. В этом случае вызывающий код должен скрывать свою кнопку "подробнее".
export function notificationTargetPath(notification: Notification): string | undefined {
  const bookingId = bookingIdFromData(notification)

  if (notification.category === CategoryEnum.booking) {
    // У backend нет фильтра по id для списка бронирований — BookingsListPage
    // сам обрабатывает ?booking_id=<id>, напрямую запрашивая это бронирование
    // и показывая его как "отфильтрованный" список из одной строки вместо обычного
    // постраничного запроса.
    return bookingId != null ? `/admin/bookings?booking_id=${bookingId}` : '/admin/bookings'
  }
  if (notification.category === CategoryEnum.payment) {
    // V1PaymentsListParams.booking_id — это настоящий, уже поддерживаемый фильтр —
    // показывает все платежи, привязанные к этому бронированию (депозит, сервисный сбор, ...),
    // а не только тот, что вызвал это уведомление.
    return bookingId != null ? `/admin/payments?booking_id=${bookingId}` : '/admin/payments'
  }
  if (notification.event_type === EventTypeEnum.subscription_payment_received) {
    return '/admin/payments'
  }
  if (notification.category === CategoryEnum.subscription) {
    return '/admin/tariffs'
  }
  return undefined
}
