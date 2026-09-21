import {
  httpClient,
  useV1BookingsAddGuestCreate,
  useV1BookingsAddServiceCreate,
  useV1BookingsCancelCreate,
  useV1BookingsCheckInCreate,
  useV1BookingsCheckOutCreate,
  useV1BookingsConfirmCreate,
  useV1BookingsCreate,
  useV1BookingsPartialUpdate,
  useV1BookingsRecordManualRefundCreate,
  useV1BookingsRemoveGuestCreate,
  useV1BookingsRemoveServiceCreate,
  useV1BookingsSendGuestEmailCreate,
  useV1BookingsSetMainGuestCreate,
  useV1BookingsUndoCheckInCreate,
  type Booking,
  type BookingAddGuestRequestRequest,
  type BookingAddServiceRequestRequest,
  type BookingCancelResponse,
} from '@innos/api'
import { useMutation, useQueryClient } from '@tanstack/react-query'

// Бэкенд теперь корректно проставляет @extend_schema для всех кастомных
// экшенов Booking и нужных нам полей сериализатора (исправлено 2026-07-17,
// и снова 2026-07-28 для confirm/check_in/check_out/undo_check_in) —
// сгенерированным хукам/типам можно полностью доверять, самодельные вызовы
// httpClient не нужны, ЗА ИСКЛЮЧЕНИЕМ record_manual_payment и
// cancellation_preview (по состоянию на 2026-07-22 всё ещё без
// @extend_schema, поэтому их сгенерированные типы запроса/ответа неверны —
// написаны вручную ниже, как раньше были обходные пути для
// avatar/change-password до 2026-07-20, пока это тоже не передадут в работу
// и не исправят.
// Этот файл только добавляет тонкую обвязку инвалидации, которой нет в сгенерированных хуках.

export {
  useV1BookingsRetrieve as useBooking,
  useV1BookingsList as useBookingsList,
  useV1BookingsOccupancyRetrieve as useBookingsOccupancy,
} from '@innos/api'

export const bookingsQueryKey = ['/api/v1/bookings/']
export const bookingsOccupancyQueryKey = ['/api/v1/bookings/occupancy/']
export const bookingQueryKey = (bookingId: number) => [`/api/v1/bookings/${bookingId}/`]

export function useCreateBooking() {
  const queryClient = useQueryClient()
  return useV1BookingsCreate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: bookingsQueryKey })
        queryClient.invalidateQueries({ queryKey: bookingsOccupancyQueryKey })
      },
    },
  })
}

export function useResizeBooking(bookingId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1BookingsPartialUpdate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: bookingsQueryKey })
        queryClient.invalidateQueries({ queryKey: bookingsOccupancyQueryKey })
        queryClient.invalidateQueries({ queryKey: bookingQueryKey(bookingId) })
      },
    },
  })
  return {
    ...mutation,
    // total_price здесь опционален намеренно: бэкенд пропускает собственный
    // пересчёт только когда total_price присутствует в ТОМ ЖЕ PATCH, что и
    // изменение дат (bookings/serializers.py BookingSerializer.update()) —
    // поэтому отправка его вместе с check_in/check_out это способ, которым
    // владелец фиксирует кастомную цену вместо автоматической; если его не
    // передавать, цена пересчитывается как обычно. `unit` (top-drag на
    // шахматке, перенос бронирования в другой юнит) точно так же опционален
    // и идёт через тот же самый PATCH — unit теперь тоже входит в
    // PRICE_RELEVANT_FIELDS, поэтому если не передавать total_price вместе
    // с изменением unit, цена тоже пересчитается под тарифы нового юнита.
    mutateAsync: (
      data:
        | { check_in: string; total_price?: string; unit?: number; rate_plan?: number | null }
        | { check_out: string; total_price?: string; unit?: number; rate_plan?: number | null }
        | { check_in: string; check_out: string; total_price?: string; unit?: number; rate_plan?: number | null },
    ) => mutation.mutateAsync({ id: bookingId, data }),
  }
}

function useBookingActionInvalidation(bookingId: number) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: bookingsQueryKey })
    queryClient.invalidateQueries({ queryKey: bookingsOccupancyQueryKey })
    queryClient.invalidateQueries({ queryKey: bookingQueryKey(bookingId) })
  }
}

export function useConfirmBooking(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsConfirmCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

// @extend_schema для cancel по-прежнему документирует только ветку
// «canceled» (BookingCancelResponse, все поля обязательны) — ветка
// source=channel (владелец, не суперпользователь) вместо этого возвращает
// тело другой формы, см. bookings/views.py BookingViewSet.cancel.
// Сгенерированный тип для этой ветки неверен; этот локальный union —
// настоящий контракт, приводится типом в месте вызова, как ниже
// CancellationPreview делает для cancellation_preview.
export type CancelBookingResult =
  | (BookingCancelResponse & { status: 'canceled' })
  | { status: 'cancellation_requested'; cancellation_requested_at: string; already_requested: boolean }

export function useCancelBooking(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsCancelCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (comment?: string) =>
      mutation.mutateAsync({ id: bookingId, data: comment ? { comment } : undefined }) as Promise<CancelBookingResult>,
  }
}

export function useCheckIn(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsCheckInCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

export function useCheckOut(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsCheckOutCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

// Откатывает «Заселён» обратно в «Не заселён» (исправление ошибки
// ресепшена) — только пока бронирование ещё не выселено (см.
// BookingViewSet.undo_check_in); не трогает booking.status. Аналогичного
// отката для check_out нет — этот переход также завершает бронирование,
// он однонаправленный.
export function useUndoCheckIn(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsUndoCheckInCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

export function useAddGuest(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsAddGuestCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (data: BookingAddGuestRequestRequest) => mutation.mutateAsync({ id: bookingId, data }),
  }
}

export function useRemoveGuest(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsRemoveGuestCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (bookingGuestId: number) =>
      mutation.mutateAsync({ id: bookingId, data: { booking_guest_id: bookingGuestId } }),
  }
}

// Переключает, какой из уже добавленных взрослых гостей является
// контактным лицом бронирования (BookingGuest.is_main) — бэкенд
// автоматически снимает флаг с предыдущего (BookingGuest.save()),
// отклоняет гостей без email/телефона и детей (bookings/views.py
// BookingViewSet.set_main_guest).
export function useSetMainGuest(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsSetMainGuestCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (bookingGuestId: number) =>
      mutation.mutateAsync({ id: bookingId, data: { booking_guest_id: bookingGuestId } }),
  }
}

// guests_count — это обычное записываемое поле при обновлении (в отличие
// от `guests`, которое бэкенд молча отбрасывает при PATCH — изменения
// состава происходят только через add_guest/remove_guest). Увеличение
// открывает пустой слот гостя в GuestsModal; уменьшение ниже текущего
// числа зарегистрированных гостей разрешено намеренно — это помечает
// бронирование как требующее сверки (зарегистрированное число больше не
// совпадает с заявленным), не удаляя никого, оставляя этот выбор владельцу.
export function useUpdateGuestsCount(bookingId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1BookingsPartialUpdate({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: bookingsQueryKey })
        queryClient.invalidateQueries({ queryKey: bookingQueryKey(bookingId) })
      },
    },
  })
  return {
    ...mutation,
    mutateAsync: (guestsCount: number) => mutation.mutateAsync({ id: bookingId, data: { guests_count: guestsCount } }),
  }
}

// Простой PATCH только с total_price всегда побеждает пересчёт (см.
// комментарий у useResizeBooking) — используется, чтобы дать владельцу
// переопределить цену после add_service/remove_service, которые (в отличие
// от изменений дат/гостей) всегда применяют собственную дельту цены
// немедленно на сервере без возможности отказаться от этого в том же
// запросе.
export function useUpdateTotalPrice(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (totalPrice: string) => mutation.mutateAsync({ id: bookingId, data: { total_price: totalPrice } }),
  }
}

// comment — обычное записываемое поле у Booking (bookings/serializers.py) —
// не read_only, не влияет на цену, никаких побочных эффектов пересчёта, о
// которых нужно беспокоиться, в отличие от total_price/дат выше.
export function useUpdateComment(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (comment: string) => mutation.mutateAsync({ id: bookingId, data: { comment } }),
  }
}

// Управляет 5 автоматическими письмами гостю (created/confirmed/canceled/
// payment expired/payment failed — bookings/notifications.py) — не влияет
// на экшен send_guest_email ниже, который отправляет всегда. Обычное
// записываемое поле Booking, той же формы, что и useUpdateComment.
export function useUpdateAutoSendGuestEmails(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (autoSendGuestEmails: boolean) =>
      mutation.mutateAsync({ id: bookingId, data: { auto_send_guest_emails: autoSendGuestEmails } }),
  }
}

// «Отправить бронь гостю» — отправляет унифицированное письмо-сводку по
// бронированию контактному гостю прямо сейчас, полностью игнорируя
// auto_send_guest_emails (бэкенд: BookingViewSet.send_guest_email).
// Возвращает 400, если нет контактного гостя с email — обрабатывается
// через extractErrorMessage в месте вызова, предварительная проверка на
// клиенте не нужна.
export function useSendGuestEmail(bookingId: number) {
  const mutation = useV1BookingsSendGuestEmailCreate()
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

// Тот же автоматический пересчёт через PRICE_RELEVANT_FIELDS, что и у
// useResizeBooking — бэкенд пересчитывает early_checkin_fee/
// late_checkout_fee (и total_price) из этих полей при PATCH, отправлять
// total_price вместе с ними не нужно.
export function useUpdateCheckinOptions(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (data: {
      requested_early_checkin: boolean
      early_checkin_hours?: number
      requested_late_checkout: boolean
      late_checkout_hours?: number
    }) => mutation.mutateAsync({ id: bookingId, data }),
  }
}

export function useAddService(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsAddServiceCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (data: BookingAddServiceRequestRequest) => mutation.mutateAsync({ id: bookingId, data }),
  }
}

export function useRemoveService(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsRemoveServiceCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (serviceId: number) => mutation.mutateAsync({ id: bookingId, data: { service_id: serviceId } }),
  }
}

// У cancellation_preview нет @extend_schema, поэтому его сгенерированный
// тип — неверный fallback (Booking) — реальная форма ответа совпадает с
// BookingCancelResponse без `status`/`refunded_payment_ids` (см.
// bookings/views.py get_cancellation_preview на бэкенде).
export interface CancellationPreview {
  total_paid: string
  platform_paid: string
  manual_paid: string
  penalty_amount: string
  acquiring_fee_amount: string
  refund_via_platform: string
  service_fee_refund_auto: boolean
  owner_settlement_amount: string
}

export function getCancellationPreview(bookingId: number): Promise<CancellationPreview> {
  return httpClient<CancellationPreview>(`/api/v1/bookings/${bookingId}/cancellation_preview/`)
}

function recordManualPayment(bookingId: number, amount?: string): Promise<Booking> {
  return httpClient<Booking>(`/api/v1/bookings/${bookingId}/record_manual_payment/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(amount != null ? { amount } : {}),
  })
}

// Принимает явную сумму — частичная оплата оставляет бронирование
// подтверждённым с уменьшенным amount_due, это можно повторять несколькими
// платежами, пока не дойдёт до нуля. UI (RecordPaymentModal) всегда
// отправляет сумму, чтобы самостоятельно применить ограничение «нельзя
// превысить остаток» перед отправкой.
export function useRecordManualPayment(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useMutation({
    mutationFn: (amount: string) => recordManualPayment(bookingId, amount),
    onSuccess: invalidate,
  })
  return mutation
}

// Только учёт — платформа никогда не перемещала эти деньги, так что это
// лишь фиксирует, что владелец действительно вернул гостю напрямую
// (полностью, частично или вообще нет, при желании переопределяя
// собственное штрафное правило тарифа). Никогда не затрагивает возврат
// service fee, который остаётся полностью автоматическим/независимым (см.
// собственный service_fee_refund_auto у cancel).
// `atCancellation` должен быть true ТОЛЬКО для шага возврата внутри
// CancelBookingModal — он делает снапшот
// Booking.manual_refund_amount_at_cancellation на сервере. Отдельный
// шорткат «записать возврат» (RecordRefundModal, не привязанный к отмене)
// должен оставлять его false/пропущенным, иначе он ошибочно пометит
// несвязанный возврат как «возврат при отмене».
export function useRecordManualRefund(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsRecordManualRefundCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (amount?: string, atCancellation?: boolean) =>
      mutation.mutateAsync({ id: bookingId, data: { amount, at_cancellation: atCancellation } }),
  }
}
