import { useV1GuestsCreate, useV1GuestsDestroy, useV1GuestsList, useV1GuestsPartialUpdate } from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const guestsQueryKey = ['/api/v1/guests/']

export { useV1GuestsList as useGuestsList }

function useInvalidateGuests() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: guestsQueryKey })
}

export function useCreateGuest() {
  const invalidate = useInvalidateGuests()
  return useV1GuestsCreate({ mutation: { onSuccess: invalidate } })
}

export function useUpdateGuest() {
  const invalidate = useInvalidateGuests()
  return useV1GuestsPartialUpdate({ mutation: { onSuccess: invalidate } })
}

// BookingGuest.guest is on_delete=PROTECT on the backend — deleting a guest
// still attached to a booking 400s with a readable {"detail": "..."} instead
// of succeeding, so no client-side pre-check is needed here; the confirm
// modal's catch surfaces that message via extractErrorMessage like any other
// API error.
export function useDeleteGuest() {
  const invalidate = useInvalidateGuests()
  return useV1GuestsDestroy({ mutation: { onSuccess: invalidate } })
}
