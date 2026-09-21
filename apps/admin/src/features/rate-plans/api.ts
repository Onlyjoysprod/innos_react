import {
  useV1RatePlanCancellationPeriodsCreate,
  useV1RatePlanCancellationPeriodsDestroy,
  useV1RatePlanCancellationPeriodsList,
  useV1RatePlansAttachCategoryCreate,
  useV1RatePlansAttachHotelCreate,
  useV1RatePlansAttachUnitCreate,
  useV1RatePlansDetachUnitDestroy,
  useV1RatePlansDuplicateCreate,
  useV1RatePlansSetPricesCreate,
  useV1RatePlansSetRestrictionsCreate,
  type RatePlanAttachCategoryRequestRequest,
  type RatePlanAttachHotelRequestRequest,
  type RatePlanAttachUnitRequestRequest,
  type RatePlanCancellationPeriodRequest,
  type RatePlanDuplicateRequestRequest,
  type RatePlanSetPricesRequestRequest,
  type RatePlanSetRestrictionsRequestRequest,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'
import { toIsoDate } from '../../shared/utils/date'

// Теперь у backend есть корректный @extend_schema на всех 8 кастомных действиях
// RatePlan (исправлено 2026-07-17) — сгенерированные хуки/типы ниже полностью
// заслуживают доверия, вручную написанные вызовы httpClient больше не нужны.
// Этот файл лишь добавляет тонкую обвязку инвалидации, которую не несут
// сгенерированные хуки.

export { useV1RatePlansCalendarRetrieve as useRatePlanCalendar } from '@innos/api'

export const ratePlansQueryKey = ['/api/v1/rate-plans/']
export const ratePlanCalendarQueryKey = (ratePlanId: number) => [`/api/v1/rate-plans/${ratePlanId}/calendar/`]

export { toIsoDate }

export function useAttachUnit(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansAttachUnitCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlansQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (data: RatePlanAttachUnitRequestRequest) => mutation.mutateAsync({ id: ratePlanId, data }),
  }
}

export function useAttachCategory(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansAttachCategoryCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlansQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (data: RatePlanAttachCategoryRequestRequest) => mutation.mutateAsync({ id: ratePlanId, data }),
  }
}

export function useAttachHotel(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansAttachHotelCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlansQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (data: RatePlanAttachHotelRequestRequest) => mutation.mutateAsync({ id: ratePlanId, data }),
  }
}

export function useDetachUnit(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansDetachUnitDestroy({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlansQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (unitId: number) => mutation.mutateAsync({ id: ratePlanId, unitId }),
  }
}

export function useDuplicateRatePlan(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansDuplicateCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlansQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (data?: RatePlanDuplicateRequestRequest) => mutation.mutateAsync({ id: ratePlanId, data }),
  }
}

export function useSetPrices(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansSetPricesCreate({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlanCalendarQueryKey(ratePlanId) }),
    },
  })
  return {
    ...mutation,
    mutateAsync: (data: RatePlanSetPricesRequestRequest) => mutation.mutateAsync({ id: ratePlanId, data }),
  }
}

export function useSetRestrictions(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlansSetRestrictionsCreate({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlanCalendarQueryKey(ratePlanId) }),
    },
  })
  return {
    ...mutation,
    mutateAsync: (data: RatePlanSetRestrictionsRequestRequest) => mutation.mutateAsync({ id: ratePlanId, data }),
  }
}

export const ratePlanCancellationPeriodsQueryKey = ['/api/v1/rate-plan-cancellation-periods/']

export function useRatePlanCancellationPeriods(ratePlanId: number) {
  return useV1RatePlanCancellationPeriodsList(
    { rate_plan: ratePlanId },
    { query: { enabled: ratePlanId > 0 } },
  )
}

export function useCreateCancellationPeriod(ratePlanId: number) {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlanCancellationPeriodsCreate({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlanCancellationPeriodsQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (data: Omit<RatePlanCancellationPeriodRequest, 'rate_plan'>) =>
      mutation.mutateAsync({ data: { ...data, rate_plan: ratePlanId } }),
  }
}

export function useDeleteCancellationPeriod() {
  const queryClient = useQueryClient()
  const mutation = useV1RatePlanCancellationPeriodsDestroy({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ratePlanCancellationPeriodsQueryKey }) },
  })
  return {
    ...mutation,
    mutateAsync: (id: number) => mutation.mutateAsync({ id }),
  }
}
