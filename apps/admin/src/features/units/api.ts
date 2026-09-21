import {
  httpClient,
  useV1UnitsAddServiceCreate,
  useV1UnitsDuplicateCreate,
  useV1UnitsPartialUpdate,
  useV1UnitsServicesList,
  useV1UnitsUpdateServicePartialUpdate,
  type UnitDuplicateRequestRequest,
  type UnitRemoveServiceResponse,
} from '@innos/api'
import { useMutation, useQueryClient } from '@tanstack/react-query'

export const unitsQueryKey = ['/api/v1/units/']
export const unitServicesQueryKey = (unitId: number) => [`/api/v1/units/${unitId}/services/`]

// Юниты с историей бронирований больше нельзя удалить окончательно (backend
// теперь отклоняет DELETE сообщением на основе ProtectedError) — архивация
// (is_active=false) заменяет удаление: она скрывает юнит из списков/продаж,
// но сохраняет его (и его бронирования). Backend также удаляет все загруженные
// фото юнита в момент перехода в архив (perform_update в units/views.py),
// поэтому в каждом месте вызова перед подтверждением показывается
// предупреждение об этом.
export function useSetUnitActive() {
  const queryClient = useQueryClient()
  const mutation = useV1UnitsPartialUpdate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: unitsQueryKey }) },
  })
  return {
    ...mutation,
    // hotelId имеет смысл (и требуется backend'ом) только при восстановлении
    // юнита, чей отель сам всё ещё в архиве: восстановить его "на место"
    // нельзя, можно только перенести в другой активный отель в том же запросе
    // (units/views.py perform_update), что также очищает категорию юнита на
    // сервере, так как старая категория принадлежит отелю, из которого юнит
    // уходит.
    mutateAsync: (id: number, isActive: boolean, hotelId?: number) =>
      mutation.mutateAsync({ id, data: { is_active: isActive, ...(hotelId != null ? { hotel: hotelId } : {}) } }),
  }
}

export function useDuplicateUnit(unitId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1UnitsDuplicateCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: unitsQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (data?: UnitDuplicateRequestRequest) => mutation.mutateAsync({ id: unitId, data }),
  }
}

export function useUnitServices(unitId: number) {
  return useV1UnitsServicesList(unitId, { query: { enabled: unitId > 0 } })
}

export function useAddUnitServices(unitId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1UnitsAddServiceCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: unitServicesQueryKey(unitId) }) },
  })
  return {
    ...mutation,
    mutateAsync: (serviceIds: number[]) => mutation.mutateAsync({ id: unitId, data: { service_ids: serviceIds } }),
  }
}

export function useUpdateUnitServiceAvailability(unitId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1UnitsUpdateServicePartialUpdate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: unitServicesQueryKey(unitId) }) },
  })
  return {
    ...mutation,
    mutateAsync: (serviceId: number, isAvailable: boolean) =>
      mutation.mutateAsync({ id: unitId, data: { service_ids: [serviceId], is_available: isAvailable } }),
  }
}

// Тело DELETE-запроса remove_service ({"service_ids": [...]}) пока нельзя
// представить через сгенерированный fetcher — тип ответа корректен
// (UnitRemoveServiceResponse), не хватает только типизации/схемы тела запроса
// для этого одного action (отмечено, передано в relay). Написано вручную так
// же, как cancellation_preview/record_manual_payment в
// features/bookings/api.ts, вместо того чтобы блокировать всю фичу из-за этого.
function removeUnitServices(unitId: number, serviceIds: number[]): Promise<UnitRemoveServiceResponse> {
  return httpClient<UnitRemoveServiceResponse>(`/api/v1/units/${unitId}/remove_service/`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_ids: serviceIds }),
  })
}

export function useRemoveUnitServices(unitId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (serviceIds: number[]) => removeUnitServices(unitId, serviceIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: unitServicesQueryKey(unitId) }),
  })
}
