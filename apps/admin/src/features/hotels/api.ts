import { useV1HotelsPartialUpdate } from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const hotelsQueryKey = ['/api/v1/hotels/']

// Отели больше нельзя удалить окончательно — DELETE теперь всегда
// архивирует (is_active=false) и каскадно применяется к активным юнитам
// отеля (см. hotels/views.py perform_destroy). Восстановление — это простой
// PATCH is_active:true, как и для юнитов, только восстанавливаются каскадно
// на сервере СОБСТВЕННЫЕ юниты отеля — здесь ничего дополнительно отправлять не нужно.
export function useSetHotelActive() {
  const queryClient = useQueryClient()
  const mutation = useV1HotelsPartialUpdate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: hotelsQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (id: number, isActive: boolean) => mutation.mutateAsync({ id, data: { is_active: isActive } }),
  }
}
