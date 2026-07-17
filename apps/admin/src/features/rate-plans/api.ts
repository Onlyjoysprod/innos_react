import {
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
  type RatePlanDuplicateRequestRequest,
  type RatePlanSetPricesRequestRequest,
  type RatePlanSetRestrictionsRequestRequest,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

// The backend now has correct @extend_schema on all 8 custom RatePlan
// actions (fixed 2026-07-17) — the generated hooks/types below are fully
// trustworthy, no hand-rolled httpClient calls needed anymore. This file
// only adds the thin invalidation wiring the generated hooks don't carry.

export { useV1RatePlansCalendarRetrieve as useRatePlanCalendar } from '@innos/api'

export const ratePlansQueryKey = ['/api/v1/rate-plans/']
export const ratePlanCalendarQueryKey = (ratePlanId: number) => [`/api/v1/rate-plans/${ratePlanId}/calendar/`]

// Native Date methods, not `toISOString()` — that formats in UTC and can
// shift the calendar day for negative-offset local timezones.
export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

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
