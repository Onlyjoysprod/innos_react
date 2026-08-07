import { useEffect, useMemo } from 'react'
import { useWidgetAvailabilityRetrieve, WidgetAvailabilityRetrieveMode, type WidgetAvailabilityRetrieveParams } from '@innos/api'
import { addDays, toIsoDate } from '../../shared/utils/date'

const AVAILABILITY_WINDOW_DAYS = 365

interface WidgetAvailabilityScope {
  unitId?: number
  hotelId?: number
  categoryId?: number
  /** The guest's picked check-in date, if any — unlocks the checkout-mode query. */
  checkIn?: string | null
  /** The guest's picked check-out date, if any — only used to re-validate the selection below. */
  checkOut?: string | null
  /** mode=checkin filter — narrow to dates where early check-in is open. */
  earlyCheckin?: boolean
  /** mode=checkout filter — narrow to dates where late checkout is open. */
  lateCheckout?: boolean
  /** Skip both requests entirely — e.g. a catalog widget with no date field to highlight. */
  enabled?: boolean
  /**
   * Fires once fresh availability data shows the current checkIn/checkOut is
   * no longer valid — e.g. flipping the early-checkin/late-checkout toggle
   * changed what's open on those specific days. Only fires on an actual
   * mismatch (checked against real query results, not a "did something
   * change" guess), so it's safe to always pass and won't clear a selection
   * a toggle flip didn't actually affect.
   */
  onSelectionInvalid?: () => void
}

function useUnavailableDates(widgetKey: string, params: WidgetAvailabilityRetrieveParams, enabled: boolean) {
  const query = useWidgetAvailabilityRetrieve(widgetKey, params, { query: { enabled } })
  const dates = useMemo(() => new Set(query.data?.unavailable_dates ?? []), [query.data])
  return { dates, data: query.data }
}

/**
 * Backend note: check-in and check-out validity are genuinely different
 * computations, not the same set reused — a date can be blocked as check-in
 * (a neighboring booking already starts there) while still valid as
 * check-out (this guest just leaves before that neighbor's standard arrival
 * time). So this runs two independent queries rather than switching one
 * query's mode by selection phase: checkin-mode always (once `enabled`),
 * checkout-mode additionally once `checkIn` is picked — kept alive even
 * after `checkOut` is also picked, so a later early/late toggle flip can
 * still re-validate both ends of an already-complete selection.
 */
export function useWidgetAvailability(widgetKey: string, scope: WidgetAvailabilityScope = {}) {
  const enabled = scope.enabled ?? true
  const todayIso = useMemo(() => toIsoDate(new Date()), [])

  const checkinDateFrom = todayIso
  const checkinDateTo = addDays(checkinDateFrom, AVAILABILITY_WINDOW_DAYS)
  const checkin = useUnavailableDates(
    widgetKey,
    {
      date_from: checkinDateFrom,
      date_to: checkinDateTo,
      mode: WidgetAvailabilityRetrieveMode.checkin,
      early_checkin: scope.earlyCheckin || undefined,
      unit_id: scope.unitId,
      hotel_id: scope.hotelId,
      category_id: scope.categoryId,
    },
    enabled,
  )

  const checkoutDateFrom = scope.checkIn ?? todayIso
  const checkoutDateTo = addDays(checkoutDateFrom, AVAILABILITY_WINDOW_DAYS)
  const checkout = useUnavailableDates(
    widgetKey,
    {
      date_from: checkoutDateFrom,
      date_to: checkoutDateTo,
      mode: WidgetAvailabilityRetrieveMode.checkout,
      check_in: scope.checkIn ?? undefined,
      late_checkout: scope.lateCheckout || undefined,
      unit_id: scope.unitId,
      hotel_id: scope.hotelId,
      category_id: scope.categoryId,
    },
    enabled && Boolean(scope.checkIn),
  )

  // Re-checked whenever fresh data arrives for either query (i.e. whenever a
  // toggle flip actually resolves) — deliberately depends on the query
  // results themselves, not on the checkIn/checkOut values, so this never
  // fires just because the guest is mid-picking a new range.
  useEffect(() => {
    if (!scope.onSelectionInvalid || !scope.checkIn) return
    const checkInBlocked = checkin.dates.has(scope.checkIn)
    const checkOutBlocked = Boolean(scope.checkOut) && checkout.dates.has(scope.checkOut!)
    if (checkInBlocked || checkOutBlocked) {
      scope.onSelectionInvalid()
    }
    // Intentionally scoped to the two data sets — see comment above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkin.data, checkout.data])

  const isSelectingCheckout = Boolean(scope.checkIn) && !scope.checkOut
  const inWindow = (date: string, from: string, to: string) => date >= from && date <= to

  // A date outside the fetched window (before check-in on the checkout side,
  // or simply beyond the year-long horizon on either side) means "we have no
  // data saying this is fine" — treat as blocked, not as silently enabled.
  // Checkout additionally can never land on or before check-in itself
  // (zero/negative-night stay), which the backend isn't asked to police.
  const isAvailable = (date: string) => {
    if (isSelectingCheckout) {
      // The check-in date itself stays clickable (not excluded) even though
      // it's not a real checkout candidate — @mantine/dates' own range logic
      // (useDatesState.onDateChange) already resets the selection to
      // [null, null] when the same date is clicked again while picking a
      // check-out, but only if the day isn't rendered `disabled`. Excluding
      // it here would silently swallow that click and force the guest to
      // finish picking a check-out (or close/reopen the field) just to
      // restart from a different check-in.
      if (date === scope.checkIn) return true
      if (date < scope.checkIn!) return false
      return inWindow(date, checkoutDateFrom, checkoutDateTo) && !checkout.dates.has(date)
    }
    return inWindow(date, checkinDateFrom, checkinDateTo) && !checkin.dates.has(date)
  }

  return {
    excludeDate: (date: string) => !isAvailable(date),
    getDayProps: (date: string) => {
      // The picked endpoint(s) get a solid fill — distinct from plain
      // "available" days — same green family, just a stronger shade.
      if (date === scope.checkIn || date === scope.checkOut) {
        return { style: { backgroundColor: 'var(--mantine-color-green-6)', color: 'var(--mantine-color-white)' } }
      }
      return isAvailable(date) ? { style: { backgroundColor: 'var(--mantine-color-green-1)', color: 'var(--mantine-color-green-9)' } } : {}
    },
  }
}
