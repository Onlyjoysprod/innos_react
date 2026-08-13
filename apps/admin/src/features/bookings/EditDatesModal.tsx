import { Button, Group, Modal, NumberInput, Stack, Text } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import { useV1BookingsOccupancyRetrieve } from '@innos/api'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { addDays, toIsoDate } from '../../shared/utils/date'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useResizeBooking } from './api'

const RESIZE_HORIZON_DAYS = 365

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
  const [customPrice, setCustomPrice] = useState<number | ''>('')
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

  const handleSubmit = async () => {
    if (!range[0] || !range[1]) return
    try {
      await mutation.mutateAsync({
        check_in: range[0],
        check_out: range[1],
        ...(initialUnitOverride ? { unit: initialUnitOverride.unitId } : {}),
        ...(customPrice !== '' ? { total_price: String(customPrice) } : {}),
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
        <NumberInput
          label={t('bookings.customPriceLabel')}
          description={t('bookings.customPriceHint', { current: formatMoney(currentTotalPrice, currency) })}
          placeholder={t('bookings.customPricePlaceholder')}
          value={customPrice}
          onChange={(value) => setCustomPrice(value === '' ? '' : Number(value))}
          min={0}
          decimalScale={2}
          suffix={` ${currencySymbol(currency)}`}
        />
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!range[0] || !range[1]} loading={mutation.isPending}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
