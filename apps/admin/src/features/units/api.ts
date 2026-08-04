import {
  httpClient,
  useV1UnitsAddServiceCreate,
  useV1UnitsDuplicateCreate,
  useV1UnitsServicesList,
  useV1UnitsUpdateServicePartialUpdate,
  type UnitDuplicateRequestRequest,
  type UnitRemoveServiceResponse,
} from '@innos/api'
import { useMutation, useQueryClient } from '@tanstack/react-query'

export const unitsQueryKey = ['/api/v1/units/']
export const unitServicesQueryKey = (unitId: number) => [`/api/v1/units/${unitId}/services/`]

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

// remove_service's DELETE body ({"service_ids": [...]}) isn't representable
// through the generated fetcher yet — its response type is correct
// (UnitRemoveServiceResponse), only the request body typing/schema is
// missing for this one action (flagged, relay pending). Hand-rolled the
// same way cancellation_preview/record_manual_payment are in
// features/bookings/api.ts, rather than blocking the whole feature on it.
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
