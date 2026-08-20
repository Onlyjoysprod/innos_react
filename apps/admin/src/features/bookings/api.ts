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

// Backend has correct @extend_schema on all Booking custom actions and the
// serializer fields we need (fixed 2026-07-17, and again 2026-07-28 for
// confirm/check_in/check_out/undo_check_in) — generated hooks/types are
// fully trustworthy, no hand-rolled httpClient calls needed, EXCEPT
// record_manual_payment and cancellation_preview (still lack @extend_schema
// as of 2026-07-22, so their generated request/response types are wrong —
// hand-rolled below like the pre-2026-07-20 avatar/change-password
// workarounds were, until that gets relayed and fixed too.
// This file only adds the thin invalidation wiring the generated hooks don't carry.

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
    // total_price is optional here on purpose: the backend only skips its own
    // recalculation when total_price is present in the SAME PATCH as the
    // date change (bookings/serializers.py BookingSerializer.update()) — so
    // sending it alongside check_in/check_out is how the owner locks in a
    // custom price instead of the automatic one; omitting it lets the price
    // recalculate as usual. `unit` (chessboard top-drag, moving the booking to
    // a different unit) is likewise optional and goes through the exact same
    // PATCH — unit is now in PRICE_RELEVANT_FIELDS too, so omitting
    // total_price alongside a unit change also lets it recalculate for the
    // new unit's pricing.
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

// cancel's @extend_schema still only documents the "canceled" branch
// (BookingCancelResponse, all fields required) — the source=channel branch
// (owner, non-superuser) returns a differently-shaped body instead, see
// bookings/views.py BookingViewSet.cancel. The generated type is wrong for
// that branch; this local union is the real contract, cast at the call site
// like CancellationPreview below does for cancellation_preview.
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

// Rolls "Заселён" back to "Не заселён" (front-desk mistake correction) —
// only while the booking hasn't been checked out yet (see BookingViewSet.
// undo_check_in); doesn't touch booking.status. No analogous undo for
// check_out — that transition also completes the booking, one-way.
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

// Switches which already-added adult guest is the booking's contact
// (BookingGuest.is_main) — backend auto-unsets the previous one
// (BookingGuest.save()), rejects guests without email/phone or children
// (bookings/views.py BookingViewSet.set_main_guest).
export function useSetMainGuest(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsSetMainGuestCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (bookingGuestId: number) =>
      mutation.mutateAsync({ id: bookingId, data: { booking_guest_id: bookingGuestId } }),
  }
}

// guests_count is a plain writable field on update (unlike `guests`, which
// the backend silently drops on PATCH — composition changes only ever go
// through add_guest/remove_guest). Raising it opens up a blank guest slot in
// GuestsModal; lowering it below the currently-registered guest count is
// allowed on purpose — it flags the booking as needing reconciliation
// (registered count no longer matches the declared one) without deleting
// anyone, leaving that choice to the owner.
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

// A plain total_price-only PATCH always wins over recalculation (see
// useResizeBooking's comment) — used to let the owner override the price
// after add_service/remove_service, which (unlike date/guest changes) always
// apply their own price delta immediately server-side with no way to opt out
// in the same request.
export function useUpdateTotalPrice(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (totalPrice: string) => mutation.mutateAsync({ id: bookingId, data: { total_price: totalPrice } }),
  }
}

// comment is a plain writable field on Booking (bookings/serializers.py) —
// not read_only, not price-relevant, no recalculation side effects to worry
// about, unlike total_price/dates above.
export function useUpdateComment(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (comment: string) => mutation.mutateAsync({ id: bookingId, data: { comment } }),
  }
}

// Gates the 5 automatic guest emails (created/confirmed/canceled/payment
// expired/payment failed — bookings/notifications.py) — doesn't affect the
// always-sends send_guest_email action below. Plain writable Booking field,
// same shape as useUpdateComment.
export function useUpdateAutoSendGuestEmails(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsPartialUpdate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (autoSendGuestEmails: boolean) =>
      mutation.mutateAsync({ id: bookingId, data: { auto_send_guest_emails: autoSendGuestEmails } }),
  }
}

// "Отправить бронь гостю" — sends the unified booking-summary email to the
// contact guest right now, ignoring auto_send_guest_emails entirely (backend:
// BookingViewSet.send_guest_email). 400s if there's no contact guest with an
// email — surfaced via extractErrorMessage at the call site, no client-side
// pre-check needed.
export function useSendGuestEmail(bookingId: number) {
  const mutation = useV1BookingsSendGuestEmailCreate()
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

// Same PRICE_RELEVANT_FIELDS auto-recalculation as useResizeBooking — the
// backend recomputes early_checkin_fee/late_checkout_fee (and total_price)
// from these on PATCH, no total_price needs to be sent alongside.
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

// cancellation_preview lacks @extend_schema, so its generated type is the
// wrong fallback (Booking) — the real response shape matches
// BookingCancelResponse minus `status`/`refunded_payment_ids` (see
// bookings/views.py get_cancellation_preview on the backend).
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

// Takes an explicit amount — a partial payment leaves the booking confirmed
// with a smaller amount_due, repeatable across several payments until it
// reaches zero. The UI (RecordPaymentModal) always sends an amount so it can
// enforce the "can't exceed the balance" cap itself before submitting.
export function useRecordManualPayment(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useMutation({
    mutationFn: (amount: string) => recordManualPayment(bookingId, amount),
    onSuccess: invalidate,
  })
  return mutation
}

// Bookkeeping only — the platform never moved this money, so this just
// records what the owner actually refunded the guest directly (in full, in
// part, or not at all, overriding the tariff's own penalty rule if they
// choose to). Never touches the service fee refund, which stays fully
// automatic/independent (see cancel's own service_fee_refund_auto).
// `atCancellation` must be true ONLY for the refund step inside
// CancelBookingModal — it snapshots Booking.manual_refund_amount_at_cancellation
// server-side. The standalone "record a refund" shortcut (RecordRefundModal,
// not tied to canceling) must leave it false/omitted, or it would wrongly
// mark an unrelated refund as "the cancellation's refund".
export function useRecordManualRefund(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsRecordManualRefundCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (amount?: string, atCancellation?: boolean) =>
      mutation.mutateAsync({ id: bookingId, data: { amount, at_cancellation: atCancellation } }),
  }
}
