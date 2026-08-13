import { CategoryEnum, EventTypeEnum, type Notification } from '@innos/api'

// `data` is a deliberately untyped JSON payload (see Notification.data's own
// docstring) — its shape depends on event_type, e.g. {booking_id, unit_id}
// for booking events, {payment_id, booking_id} for a service-fee payment,
// {payment_id} only for subscription/balance (not tied to a booking). Reading
// known keys off it here is what the backend designed it for, not a schema
// workaround.
function bookingIdFromData(notification: Notification): number | undefined {
  const data = notification.data as Record<string, unknown> | null | undefined
  return typeof data?.booking_id === 'number' ? data.booking_id : undefined
}

// Returns undefined when there's nowhere sensible to send the user — e.g. a
// future notification category/event_type this build doesn't know how to
// route yet. Callers should hide their "details" affordance in that case.
export function notificationTargetPath(notification: Notification): string | undefined {
  const bookingId = bookingIdFromData(notification)

  if (notification.category === CategoryEnum.booking) {
    // The backend has no id-based filter for the bookings list — BookingsListPage
    // handles ?booking_id=<id> itself by fetching that one booking directly
    // and showing it as a single-row "filtered" list instead of the usual
    // paginated query.
    return bookingId != null ? `/admin/bookings?booking_id=${bookingId}` : '/admin/bookings'
  }
  if (notification.category === CategoryEnum.payment) {
    // V1PaymentsListParams.booking_id is a real, already-supported filter —
    // shows every payment tied to that booking (deposit, service fee, ...),
    // not just the one that triggered this notification.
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
