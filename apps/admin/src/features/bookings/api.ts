import { httpClient, useV1BookingsCancelCreate, useV1BookingsConfirmCreate, useV1BookingsCreate, useV1BookingsPartialUpdate, type Booking } from '@innos/api'
import { useMutation, useQueryClient } from '@tanstack/react-query'

// Backend has correct @extend_schema on all Booking custom actions and the
// serializer fields we need (fixed 2026-07-17) — generated hooks/types are
// fully trustworthy, no hand-rolled httpClient calls needed, EXCEPT
// record_manual_payment (still lacks @extend_schema as of 2026-07-21, so its
// generated request type is the wrong one, `BookingRequest` instead of
// `{amount?: string}` — hand-rolled below like the pre-2026-07-20 avatar/
// change-password workarounds were, until that gets relayed and fixed too.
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
    mutateAsync: (data: { check_in: string } | { check_out: string }) =>
      mutation.mutateAsync({ id: bookingId, data }),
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

export function useCancelBooking(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useV1BookingsCancelCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: () => mutation.mutateAsync({ id: bookingId }) }
}

function recordManualPayment(bookingId: number, amount?: string): Promise<Booking> {
  return httpClient<Booking>(`/api/v1/bookings/${bookingId}/record_manual_payment/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(amount != null ? { amount } : {}),
  })
}

// No amount field in the UI — this marks the *entire* current amount_due as
// paid in one action (backend defaults to that when amount is omitted),
// matching what the button means to the owner ("оплата произведена
// полностью"), not a partial-payment form.
export function useRecordManualPayment(bookingId: number) {
  const invalidate = useBookingActionInvalidation(bookingId)
  const mutation = useMutation({
    mutationFn: () => recordManualPayment(bookingId),
    onSuccess: invalidate,
  })
  return mutation
}
