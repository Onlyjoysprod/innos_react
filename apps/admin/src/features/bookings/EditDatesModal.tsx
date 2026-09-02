import { Button, Group, Loader, Modal, NumberInput, Select, Stack, Text } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import {
  getV1RatePlansCalendarRetrieveQueryOptions,
  useV1BookingsOccupancyRetrieve,
  useV1BookingsPricePreviewRetrieve,
  useV1RatePlansList,
  type V1RatePlansCalendarRetrieve200,
} from '@innos/api'
import { useQueries } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { addDays, toIsoDate } from '../../shared/utils/date'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useResizeBooking } from './api'

const RESIZE_HORIZON_DAYS = 365
// Sentinel Select value for "Без тарифа" — Mantine's Select treats a `null`
// value as "nothing selected" rather than an actively chosen option, so the
// tariff-less choice needs its own non-null string to behave like a normal
// selectable item (highlighted, comparable, etc.) instead of an empty state.
const NO_TARIFF_OPTION = '__none__'

interface EditDatesModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  unitId: number
  checkIn: string
  checkOut: string
  /** Preset from a chessboard drag-resize gesture — takes priority over [checkIn, checkOut] while set. */
  initialRangeOverride?: [string, string] | null
  /** Preset from a chessboard top-drag (move to a different unit) — takes priority over `unitId` while set. */
  initialUnitOverride?: { unitId: number; unitName: string } | null
  currentTotalPrice: string
  currency: string
  /** The booking's CURRENT tariff — null if it doesn't have one (yet). Either way, the
   * selector below always offers every tariff that covers the target unit/dates, plus
   * "Без тарифа", so a tariff-less booking can pick one up on a move just as easily as
   * a tariffed one can lose or switch its. */
  ratePlanId: number | null
}

function rangeFullyPriced(
  calendar: V1RatePlansCalendarRetrieve200 | undefined,
  unitId: number,
  rangeStart: string,
  rangeEnd: string,
): boolean {
  const unitCalendar = calendar?.[String(unitId)]
  if (!unitCalendar) return false
  for (let d = rangeStart; d < rangeEnd; d = addDays(d, 1)) {
    const day = unitCalendar[d]
    if (!day || day.price == null || day.sales_closed) return false
  }
  return true
}

export function EditDatesModal({
  opened,
  onClose,
  bookingId,
  unitId,
  checkIn,
  checkOut,
  initialRangeOverride,
  initialUnitOverride,
  currentTotalPrice,
  currency,
  ratePlanId,
}: EditDatesModalProps) {
  const { t } = useTranslation()
  // Lazy initializer (not just [checkIn, checkOut]) so a fresh mount already
  // reflects a preset override from the start — this modal is now sometimes
  // mounted fresh with the override already set (ChessboardMoveConfirmModal,
  // after a chessboard drag), where useSyncEffect's own "trust the initial
  // state, don't fire on mount" rule would otherwise silently ignore it: its
  // deps snapshot itself on that same first render, so it never sees a
  // "change" to sync.
  const [range, setRange] = useState<[string | null, string | null]>(() => initialRangeOverride ?? [checkIn, checkOut])
  // Holds ONLY an explicit manual override — the suggested default (current
  // price for "без тарифа", fetched preview once a tariff's number arrives)
  // is a plain derived value below (suggestedPrice), recomputed fresh every
  // render from live props/query data. Deliberately NOT synced into state via
  // an effect: an effect keyed on "did the suggestion's value change" is
  // exactly what silently went stale here before — e.g. isTariffless reads
  // `true` both before coverage-checking has resolved AND once it settles on
  // "confirmed no tariff covers this", so a change-only effect could see no
  // difference to react to and never re-fire; a derived value can't go stale
  // like that since it's recomputed unconditionally on every render.
  const [customPrice, setCustomPrice] = useState<number | ''>('')
  // Once the admin types into the price field themselves (or hits "прежняя
  // цена"), the derived suggestion above stops driving what's shown/saved —
  // same "explicit value always wins" convention as the backend's own
  // total_price handling.
  const [priceTouched, setPriceTouched] = useState(false)
  // undefined — no explicit pick yet, use the auto-computed default (current
  // tariff if still compatible with the target unit/dates, else the first
  // other compatible one, else "без тарифа"). null is itself a valid explicit
  // pick ("без тарифа" chosen on purpose) — kept distinct from undefined so
  // effectiveRatePlanId below can tell "never touched" from "chose none".
  const [ratePlanOverride, setRatePlanOverride] = useState<number | null | undefined>(undefined)
  const mutation = useResizeBooking(bookingId)

  // A pending unit move (chessboard top-drag) checks availability against
  // the TARGET unit, not the booking's current one — that's the unit these
  // dates would actually land in if saved.
  const effectiveUnitId = initialUnitOverride?.unitId ?? unitId

  const todayIso = useMemo(() => toIsoDate(new Date()), [])
  // Resizing can also move a booking's dates into the past (backdating a
  // manual entry) — look behind "today" too, or past dates would default to
  // "free" just because they were never fetched.
  const { data: occupancy } = useV1BookingsOccupancyRetrieve(
    {
      unit_ids: String(effectiveUnitId),
      start_date: addDays(todayIso, -RESIZE_HORIZON_DAYS),
      end_date: addDays(todayIso, RESIZE_HORIZON_DAYS),
    },
    { query: { enabled: opened } },
  )
  // Own dates show up as occupied too (this booking still holds them) —
  // excluded by booking_id so resizing within/around the current range isn't
  // blocked by the booking itself. Irrelevant (nothing to exclude) once the
  // unit itself is changing, since this booking never held any days there.
  const occupiedDates = useMemo(() => {
    const dates = new Set<string>()
    for (const [date, info] of Object.entries(occupancy?.[String(effectiveUnitId)] ?? {})) {
      if (info != null && info.booking_id !== bookingId) dates.add(date)
    }
    return dates
  }, [occupancy, effectiveUnitId, bookingId])
  // get_occupancy_by_unit deliberately does NOT add an extra day for
  // requested_early_checkin (unlike late_checkout, which adds check_out) —
  // the conflict falls on the neighbor's own check_in day, which is always
  // occupied anyway as its first night. That's enough to block it as a
  // normal START, but the END/checkout role below only checks nights
  // strictly *before* the date, never the end date itself — so it'd
  // otherwise miss this exact conflict (is_available_for_dates rejects a
  // checkout landing on a neighbor's check_in when early check-in is
  // approved there).
  const earlyCheckinArrivalDates = useMemo(() => {
    const dates = new Set<string>()
    for (const [date, info] of Object.entries(occupancy?.[String(effectiveUnitId)] ?? {})) {
      if (info != null && info.booking_id !== bookingId && info.check_in === date && info.requested_early_checkin) {
        dates.add(date)
      }
    }
    return dates
  }, [occupancy, effectiveUnitId, bookingId])

  useSyncEffect([opened, checkIn, checkOut, initialRangeOverride], () => {
    if (opened) {
      setRange(initialRangeOverride ?? [checkIn, checkOut])
      setCustomPrice('')
      setPriceTouched(false)
      setRatePlanOverride(undefined)
    }
  })

  // Checkout doesn't consume a night, so a date blocked by a neighboring
  // booking's own check-in can still be picked as this range's END, as long
  // as no night strictly between the chosen start and it is itself blocked,
  // and the end date itself isn't a neighbor's early-checkin arrival day.
  const [rangeStart, rangeEnd] = range
  const isSelectingEnd = rangeStart != null && rangeEnd == null
  const excludeDate = (date: string) => {
    if (!isSelectingEnd) return occupiedDates.has(date)
    if (date <= rangeStart) return true
    if (earlyCheckinArrivalDates.has(date)) return true
    for (let d = rangeStart; d < date; d = addDays(d, 1)) {
      if (occupiedDates.has(d)) return true
    }
    return false
  }

  // Tariff compatibility is now checked unconditionally — a tariff-less
  // booking can pick one up on a move exactly like a tariffed one can switch
  // or drop its, so there's no separate "only bother if it already had one"
  // branch anymore (see the unification note on ratePlanId above).
  const { data: ratePlansData } = useV1RatePlansList({ page: 1 }, { query: { enabled: opened } })
  // Only ACTIVE rate plans attached to the TARGET unit can possibly cover
  // it. is_active matters here specifically because the backend's rate_plan
  // field (both on BookingSerializer and the price_preview action) only
  // accepts active tariffs — a booking can still reference an inactive one
  // from before it was deactivated, but that reference can't be re-selected
  // or previewed going forward, so it's excluded from candidates entirely
  // rather than offered as a choice that would then fail to save.
  const candidateRatePlans = useMemo(
    () => (ratePlansData?.results ?? []).filter((rp) => rp.is_active && rp.unit_ids.includes(effectiveUnitId)),
    [ratePlansData, effectiveUnitId],
  )
  const calendarQueries = useQueries({
    queries: candidateRatePlans.map((rp) =>
      getV1RatePlansCalendarRetrieveQueryOptions(
        rp.id,
        { unit_ids: String(effectiveUnitId), start_date: rangeStart ?? '', end_date: rangeEnd ?? '' },
        { query: { enabled: opened && Boolean(rangeStart) && Boolean(rangeEnd) } },
      ),
    ),
  })
  const compatibleRatePlans = rangeStart && rangeEnd
    ? candidateRatePlans.filter((_, index) => {
        const query = calendarQueries[index]
        return query?.isSuccess && rangeFullyPriced(query.data, effectiveUnitId, rangeStart, rangeEnd)
      })
    : []
  const isCheckingCoverage =
    Boolean(rangeStart) && Boolean(rangeEnd) && (ratePlansData === undefined || calendarQueries.some((q) => q.isLoading))

  // Default selection: the booking's current tariff if it's still compatible
  // with the target unit/dates; otherwise the first other compatible one —
  // but ONLY when the booking already had some tariff to begin with. A
  // booking that started tariff-less stays defaulted to "без тарифа" even
  // when the target happens to have compatible options available — picking
  // one up is something the admin opts into via the selector, not something
  // that happens to it just because a move landed somewhere sellable. An
  // explicit pick (ratePlanOverride, including an explicit "без тарифа" —
  // that's `null`, distinct from `undefined`/"never touched") is honored as
  // long as it's still valid, and silently falls through to this same
  // default the moment a range/unit edit invalidates it, rather than sending
  // a now-invalid rate plan id.
  const overrideIsValid =
    ratePlanOverride !== undefined && (ratePlanOverride === null || compatibleRatePlans.some((rp) => rp.id === ratePlanOverride))
  const defaultRatePlanId =
    ratePlanId == null
      ? null
      : compatibleRatePlans.some((rp) => rp.id === ratePlanId)
        ? ratePlanId
        : (compatibleRatePlans[0]?.id ?? null)
  const effectiveRatePlanId = overrideIsValid ? ratePlanOverride : defaultRatePlanId
  const isTariffless = effectiveRatePlanId == null

  // Preview of what this booking would cost under effectiveRatePlanId for
  // the target unit/dates — lets the price field show a real number instead
  // of staying blank until save, and re-fetches (via the query key) whenever
  // the admin switches tariffs in the selector above, so comparing
  // candidates doesn't require actually saving each one to see its price.
  const previewEnabled =
    opened && !isCheckingCoverage && !isTariffless && Boolean(rangeStart) && Boolean(rangeEnd)
  const { data: pricePreview } = useV1BookingsPricePreviewRetrieve(
    bookingId,
    { rate_plan_id: effectiveRatePlanId ?? 0, unit_id: effectiveUnitId, check_in: rangeStart ?? '', check_out: rangeEnd ?? '' },
    { query: { enabled: previewEnabled } },
  )

  // The suggested default for whatever the selection currently resolves to —
  // a plain derived value (not synced into state), so it can never go stale:
  // recomputed fresh on every render straight from live props/query data,
  // with no dependency-array/"did the effect actually re-fire" question to
  // get wrong. This replaced an earlier useSyncEffect version that had
  // exactly that bug: isTariffless reads `true` both before coverage-checking
  // has resolved AND once it settles on "confirmed no tariff covers this" —
  // whenever the real answer matched the initial guess, the dependency array
  // never visibly changed, so the effect silently never re-fired and the
  // field was left showing a stale/empty value (the reported "цена не всегда
  // подставляется" bug). '' while still determining coverage (don't flash a
  // guess ahead of the real answer), the previous total for "без тарифа"
  // (nothing to recompute from), or the fetched preview once a tariff's
  // number has actually arrived (still '' for the brief window between a
  // tariff resolving and its preview finishing).
  const suggestedPrice: number | '' = isCheckingCoverage
    ? ''
    : isTariffless
      ? Number(currentTotalPrice)
      : pricePreview
        ? Number(pricePreview.total_price)
        : ''
  // What's actually shown/submitted — the admin's own typed-in value once
  // they've touched the field (or hit "прежняя цена"), the live suggestion
  // otherwise.
  const displayedPrice = priceTouched ? customPrice : suggestedPrice

  const handleSubmit = async () => {
    if (!range[0] || !range[1]) return
    try {
      await mutation.mutateAsync({
        check_in: range[0],
        check_out: range[1],
        ...(initialUnitOverride ? { unit: initialUnitOverride.unitId } : {}),
        rate_plan: effectiveRatePlanId,
        ...(displayedPrice !== '' ? { total_price: String(displayedPrice) } : {}),
      })
      notifications.show({
        color: 'green',
        message: t(initialUnitOverride ? 'bookings.moveSuccessMessage' : 'bookings.resizeSuccessMessage'),
      })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const ratePlanSelectOptions = [
    { value: NO_TARIFF_OPTION, label: t('bookings.ratePlanNoneOption') },
    ...compatibleRatePlans.map((rp) => ({ value: String(rp.id), label: rp.name })),
  ]

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t(initialUnitOverride ? 'bookings.moveBookingTitle' : 'bookings.editDatesTitle')}
    >
      <Stack gap="sm">
        {initialUnitOverride && (
          <Text size="sm" c="blue">
            {t('bookings.newUnitLabel', { name: initialUnitOverride.unitName })}
          </Text>
        )}
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={`${t('bookings.form.checkInLabel')} — ${t('bookings.form.checkOutLabel')}`}
          description={t('bookings.editDatesOccupancyHint')}
          value={range}
          onChange={setRange}
          excludeDate={excludeDate}
          // Without this the popup calendar opens on today's month regardless
          // of `value` — harmless when editing a booking in the current
          // month, but after a chessboard drag lands a preset range in a
          // DIFFERENT month (initialRangeOverride), the text field shows the
          // right dates while the calendar itself would still open on the
          // wrong month, so it wouldn't even highlight the selected range.
          defaultDate={range[0] ?? undefined}
        />

        {isCheckingCoverage ? (
          <Group gap="xs">
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              {t('bookings.ratePlanSelectLabel')}…
            </Text>
          </Group>
        ) : (
          <Select
            label={t('bookings.ratePlanSelectLabel')}
            data={ratePlanSelectOptions}
            value={effectiveRatePlanId != null ? String(effectiveRatePlanId) : NO_TARIFF_OPTION}
            onChange={(value) => {
              // An explicit tariff switch should always show that tariff's
              // own price — overrides a previously typed-in custom price the
              // same way picking a different tariff would if done from
              // scratch, so comparing candidates stays meaningful.
              setPriceTouched(false)
              setRatePlanOverride(value === NO_TARIFF_OPTION || !value ? null : Number(value))
            }}
            allowDeselect={false}
          />
        )}

        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('bookings.customPriceLabel')}
          </Text>
          <Text size="xs" c="dimmed">
            {isTariffless
              ? t('bookings.customPriceHintNoTariff', { current: formatMoney(currentTotalPrice, currency) })
              : pricePreview
                ? t('bookings.customPriceHintWithPreview', {
                    current: formatMoney(currentTotalPrice, currency),
                    suggested: formatMoney(pricePreview.total_price, currency),
                  })
                : t('bookings.customPriceHintCurrentOnly', { current: formatMoney(currentTotalPrice, currency) })}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="subtle"
              size="compact-xs"
              onClick={() => {
                setPriceTouched(true)
                setCustomPrice(Number(currentTotalPrice))
              }}
            >
              {t('bookings.usePreviousPriceButton')}
            </Button>
          </Group>
          <NumberInput
            placeholder={t('bookings.customPricePlaceholder')}
            value={displayedPrice}
            onChange={(value) => {
              setPriceTouched(true)
              setCustomPrice(value === '' ? '' : Number(value))
            }}
            min={0}
            decimalScale={2}
            suffix={` ${currencySymbol(currency)}`}
            required={isTariffless}
          />
        </Stack>
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!range[0] || !range[1] || isCheckingCoverage || (isTariffless && displayedPrice === '')}
            loading={mutation.isPending}
          >
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
