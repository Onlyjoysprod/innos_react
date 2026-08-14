import { useV1HotelsPartialUpdate } from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const hotelsQueryKey = ['/api/v1/hotels/']

// Hotels can no longer be hard-deleted — DELETE now always archives
// (is_active=false) and cascades to the hotel's own active units (see
// hotels/views.py perform_destroy). Restoring is a plain PATCH is_active:true,
// same as units, except it's the hotel's OWN units that get restored
// cascadingly server-side — nothing extra to send here.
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
