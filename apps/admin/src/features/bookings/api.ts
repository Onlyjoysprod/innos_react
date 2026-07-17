import { useV1BookingsCreate, useV1BookingsPartialUpdate } from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

// Backend has correct @extend_schema on all Booking custom actions and the
// serializer fields we need (fixed 2026-07-17) — generated hooks/types are
// fully trustworthy, no hand-rolled httpClient calls needed. This file only
// adds the thin invalidation wiring the generated hooks don't carry.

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
