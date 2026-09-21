import {
  httpClient,
  useV1UnitCategoriesAddServiceCreate,
  useV1UnitCategoriesServicesList,
  useV1UnitCategoriesUpdateServicePartialUpdate,
  type CategoryRemoveServiceResponse,
} from '@innos/api'
import { useMutation, useQueryClient } from '@tanstack/react-query'

export const categoryServicesQueryKey = (categoryId: number) => [`/api/v1/unit-categories/${categoryId}/services/`]

export function useCategoryServices(categoryId: number) {
  return useV1UnitCategoriesServicesList(categoryId, { query: { enabled: categoryId > 0 } })
}

export function useAddCategoryServices(categoryId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1UnitCategoriesAddServiceCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryServicesQueryKey(categoryId) }) },
  })
  return {
    ...mutation,
    mutateAsync: (serviceIds: number[]) => mutation.mutateAsync({ id: categoryId, data: { service_ids: serviceIds } }),
  }
}

export function useUpdateCategoryServiceAvailability(categoryId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1UnitCategoriesUpdateServicePartialUpdate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryServicesQueryKey(categoryId) }) },
  })
  return {
    ...mutation,
    mutateAsync: (serviceId: number, isAvailable: boolean) =>
      mutation.mutateAsync({ id: categoryId, data: { service_ids: [serviceId], is_available: isAvailable } }),
  }
}

// Тело DELETE-запроса remove_service нельзя представить через сгенерированный
// fetcher (тот же пробел в схеме, что и у units/{id}/remove_service, см.
// features/units/api.ts) — написано вручную так же, пока не будет передано в relay.
function removeCategoryServices(categoryId: number, serviceIds: number[]): Promise<CategoryRemoveServiceResponse> {
  return httpClient<CategoryRemoveServiceResponse>(`/api/v1/unit-categories/${categoryId}/remove_service/`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_ids: serviceIds }),
  })
}

export function useRemoveCategoryServices(categoryId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (serviceIds: number[]) => removeCategoryServices(categoryId, serviceIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryServicesQueryKey(categoryId) }),
  })
}
