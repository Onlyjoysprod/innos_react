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

// BookingGuest.guest на backend имеет on_delete=PROTECT — удаление гостя,
// всё ещё привязанного к брони, вместо успеха возвращает 400 с читаемым
// {"detail": "..."}, поэтому предварительная проверка на клиенте здесь не
// нужна; catch в модалке подтверждения показывает это сообщение через
// extractErrorMessage, как и любую другую ошибку API.
export function useDeleteGuest() {
  const invalidate = useInvalidateGuests()
  return useV1GuestsDestroy({ mutation: { onSuccess: invalidate } })
}
