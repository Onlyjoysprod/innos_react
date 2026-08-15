import {
  ActionIcon,
  Button,
  Checkbox,
  Combobox,
  Group,
  Modal,
  NumberInput,
  Select,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  useCombobox,
} from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import {
  EarlyLateModeEnum,
  GuaranteePrepaymentTypeEnum,
  useV1BookingsOccupancyRetrieve,
  useV1GuestsCreate,
  useV1GuestsList,
  useV1HotelsList,
  useV1RatePlansCalendarRetrieve,
  useV1RatePlansList,
  useV1RatePlansPricePreviewRetrieve,
  useV1UnitCategoriesList,
  useV1UnitsCheckinOptionsRetrieve,
  useV1UnitsList,
  useV1UsersMeRetrieve,
} from '@innos/api'
import { IconPlus, IconX } from '@tabler/icons-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { PhoneInput } from '../../shared/ui/PhoneInput'
import { getMaxChildAge } from '../../shared/utils/childAge'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { addDays, toIsoDate } from '../../shared/utils/date'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useCreateBooking } from './api'

const BOOKING_HORIZON_DAYS = 365

interface BookingFormModalProps {
  opened: boolean
  onClose: () => void
  onCreated?: () => void
  initialUnitId?: number
  initialRatePlanId?: number
}

type GuestMode = 'search' | 'new'

export function BookingFormModal({
  opened,
  onClose,
  onCreated,
  initialUnitId,
  initialRatePlanId,
}: BookingFormModalProps) {
  const { t } = useTranslation()
  const combobox = useCombobox()

  const [unitId, setUnitId] = useState<string | null>(null)
  const [ratePlanId, setRatePlanId] = useState<string | null>(null)
  const [range, setRange] = useState<[string | null, string | null]>([null, null])
  const [guestsCount, setGuestsCount] = useState<number | ''>(1)
  const [children, setChildren] = useState<number[]>([])
  const [comment, setComment] = useState('')
  const [autoSendGuestEmails, setAutoSendGuestEmails] = useState(true)

  const [guestMode, setGuestMode] = useState<GuestMode>('search')
  const [guestSearch, setGuestSearch] = useState('')
  const [selectedGuestId, setSelectedGuestId] = useState<number | null>(null)
  const [selectedGuestLabel, setSelectedGuestLabel] = useState('')
  const [newFirstName, setNewFirstName] = useState('')
  const [newLastName, setNewLastName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPhone, setNewPhone] = useState('')

  const [requestedEarlyCheckin, setRequestedEarlyCheckin] = useState(false)
  const [earlyCheckinHours, setEarlyCheckinHours] = useState<number | ''>('')
  const [requestedLateCheckout, setRequestedLateCheckout] = useState(false)
  const [lateCheckoutHours, setLateCheckoutHours] = useState<number | ''>('')

  const [isManual, setIsManual] = useState(false)
  const [adjustmentType, setAdjustmentType] = useState<GuaranteePrepaymentTypeEnum>(
    GuaranteePrepaymentTypeEnum.percent,
  )
  const [adjustmentValue, setAdjustmentValue] = useState<number | ''>('')
  const [totalPrice, setTotalPrice] = useState<number | ''>('')
  // Once the owner types into the price field themselves, the price-preview
  // auto-fill below backs off — same "explicit value always wins" convention
  // as the rest of the app's price-preview fields (EditDatesModal).
  const [priceTouched, setPriceTouched] = useState(false)

  useSyncEffect([opened, initialUnitId, initialRatePlanId], () => {
    if (!opened) return
    setUnitId(initialUnitId ? String(initialUnitId) : null)
    setRatePlanId(initialRatePlanId ? String(initialRatePlanId) : null)
    setRange([null, null])
    setGuestsCount(1)
    setChildren([])
    setComment('')
    setGuestMode('search')
    setGuestSearch('')
    setSelectedGuestId(null)
    setSelectedGuestLabel('')
    setNewFirstName('')
    setNewLastName('')
    setNewEmail('')
    setNewPhone('')
    setIsManual(false)
    setAdjustmentType(GuaranteePrepaymentTypeEnum.percent)
    setAdjustmentValue('')
    setTotalPrice('')
    setPriceTouched(false)
    setRequestedEarlyCheckin(false)
    setEarlyCheckinHours('')
    setRequestedLateCheckout(false)
    setLateCheckoutHours('')
  })

  const { data: unitsData } = useV1UnitsList({ page: 1, page_size: 200 }, { query: { enabled: opened } })
  const { data: ratePlansData } = useV1RatePlansList({ page: 1 }, { query: { enabled: opened } })
  const { data: categoriesData } = useV1UnitCategoriesList({ page: 1, page_size: 200 }, { query: { enabled: opened } })
  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: opened } })
  const { data: me } = useV1UsersMeRetrieve()
  const unitOptions = (unitsData?.results ?? []).map((u) => ({ value: String(u.id), label: u.name }))
  const ratePlanOptions = (ratePlansData?.results ?? [])
    .filter((rp) => rp.is_active && unitId != null && rp.unit_ids.includes(Number(unitId)))
    .map((rp) => ({ value: String(rp.id), label: rp.name }))

  const hasRatePlan = ratePlanId != null
  const requireManual = !hasRatePlan
  const effectiveIsManual = requireManual || isManual

  const selectedUnit = unitsData?.results.find((u) => String(u.id) === unitId)
  // A child can be added to any booking regardless of the rate plan's
  // use_child_pricing setting — that flag only controls whether a separate
  // child price is applied, not whether a child guest can be registered at
  // all (backend: bookings/models.py BookingGuest.clean(), relaxed 2026-07-22).
  const maxChildAge = selectedUnit
    ? getMaxChildAge(selectedUnit, categoriesData?.results ?? [], hotelsData?.results ?? [], me)
    : 0
  const childAgeOptions = Array.from({ length: maxChildAge + 1 }, (_, age) => ({
    value: String(age),
    label: age === 0 ? t('bookings.form.childAgeUnderOne') : t('bookings.form.childAgeYears', { age }),
  }))

  // Unit capacity is split the same way the backend enforces it
  // (bookings/utils.py validate_occupancy): adult_capacity is universal
  // (adult or child), child_capacity is child-only. Adults alone are capped
  // by adult_capacity; total heads by adult_capacity + child_capacity.
  const unitAdultCapacity = selectedUnit?.adult_capacity ?? 1
  const unitChildCapacity = selectedUnit?.child_capacity ?? 0
  const unitTotalCapacity = unitAdultCapacity + unitChildCapacity
  const maxGuestsCount = unitId != null ? Math.min(unitTotalCapacity, unitAdultCapacity + children.length) : undefined
  const childrenAtCapacity = unitId == null || children.length >= Math.max(unitTotalCapacity - 1, 0)

  // guestsCount is the total headcount sent to the backend — keep it at
  // least large enough to cover the main guest plus every added child, and
  // never above what the unit can actually hold, so the created booking's
  // guest slots line up with what's on screen and with validate_occupancy.
  useSyncEffect([children.length, maxGuestsCount], () => {
    const minCount = 1 + children.length
    setGuestsCount((prev) => {
      if (prev === '' || prev < minCount) return minCount
      if (maxGuestsCount != null && prev > maxGuestsCount) return maxGuestsCount
      return prev
    })
  })

  // Only rate-plan-priced dates are selectable — a manual booking with no
  // rate plan has no per-day prices to check against, so no restriction.
  const todayIso = useMemo(() => toIsoDate(new Date()), [])
  const horizonEndIso = useMemo(() => addDays(todayIso, BOOKING_HORIZON_DAYS), [todayIso])
  // Owners can backdate a manual booking (no rate plan) to log a walk-in or
  // historical stay, so the occupancy check has to look behind "today" too —
  // otherwise past dates default to "free" simply for lack of fetched data,
  // not because the unit was actually free.
  const horizonStartIso = useMemo(() => addDays(todayIso, -BOOKING_HORIZON_DAYS), [todayIso])
  const { data: priceCalendar } = useV1RatePlansCalendarRetrieve(
    Number(ratePlanId),
    { unit_ids: unitId ?? '', start_date: todayIso, end_date: horizonEndIso },
    { query: { enabled: opened && hasRatePlan && unitId != null } },
  )
  const pricedDates = useMemo(() => {
    const dates = new Set<string>()
    const unitCalendar = unitId != null ? priceCalendar?.[unitId] : undefined
    for (const [date, day] of Object.entries(unitCalendar ?? {})) {
      if (day?.price != null) dates.add(date)
    }
    return dates
  }, [priceCalendar, unitId])

  // Rate-plan pricing only says a date is sellable, not that the unit is
  // actually free — the picker also needs occupancy so staff can't pick a
  // range that overlaps an existing booking (previously only caught at
  // submit time by the backend).
  const { data: occupancy } = useV1BookingsOccupancyRetrieve(
    { unit_ids: unitId ?? '', start_date: horizonStartIso, end_date: horizonEndIso },
    { query: { enabled: opened && unitId != null } },
  )
  const occupiedDates = useMemo(() => {
    const dates = new Set<string>()
    const unitOccupancy = unitId != null ? occupancy?.[unitId] : undefined
    for (const [date, info] of Object.entries(unitOccupancy ?? {})) {
      if (info != null) dates.add(date)
    }
    return dates
  }, [occupancy, unitId])
  // get_occupancy_by_unit deliberately does NOT add an extra day for
  // requested_early_checkin (unlike late_checkout, which adds check_out) —
  // the conflict falls on the neighbor's own check_in day, which is always
  // occupied anyway as its first night. That's enough to block it as a
  // normal START, but the END/checkout role only checks nights strictly
  // *before* the date (checkout doesn't consume a night) — so it never looks
  // at the end date itself, and would otherwise miss this exact conflict:
  // is_available_for_dates rejects a new checkout landing on a neighbor's
  // check_in when that neighbor has an approved early check-in.
  const earlyCheckinArrivalDates = useMemo(() => {
    const dates = new Set<string>()
    const unitOccupancy = unitId != null ? occupancy?.[unitId] : undefined
    for (const [date, info] of Object.entries(unitOccupancy ?? {})) {
      if (info != null && info.check_in === date && info.requested_early_checkin) dates.add(date)
    }
    return dates
  }, [occupancy, unitId])

  useSyncEffect([unitId, ratePlanId], () => {
    setRange([null, null])
  })

  const [checkIn, checkOut] = range
  // A date is "blocked" (occupied, or unpriced when a rate plan is
  // selected) — but checkout doesn't consume a night, so a blocked date can
  // still be picked as the END of a range as long as no night strictly
  // between the chosen check-in and it is itself blocked, and the end date
  // itself isn't a neighbor's early-checkin arrival day.
  const isDateBlocked = (date: string) => occupiedDates.has(date) || (hasRatePlan && !pricedDates.has(date))
  const isSelectingEnd = checkIn != null && checkOut == null
  const excludeDate = (date: string) => {
    if (!isSelectingEnd) return isDateBlocked(date)
    if (date <= checkIn) return true
    if (earlyCheckinArrivalDates.has(date)) return true
    for (let d = checkIn; d < date; d = addDays(d, 1)) {
      if (isDateBlocked(d)) return true
    }
    return false
  }
  const { data: checkinOptions } = useV1UnitsCheckinOptionsRetrieve(
    Number(unitId),
    { rate_plan_id: Number(ratePlanId), check_in: checkIn ?? '', check_out: checkOut ?? '' },
    { query: { enabled: opened && hasRatePlan && unitId != null && Boolean(checkIn) && Boolean(checkOut) } },
  )

  useSyncEffect([unitId, ratePlanId, checkIn, checkOut], () => {
    setRequestedEarlyCheckin(false)
    setEarlyCheckinHours('')
    setRequestedLateCheckout(false)
    setLateCheckoutHours('')
  })

  // Preview of what this booking would cost under the selected tariff/unit/
  // dates/guests (and, if set, the manual adjustment) — lets "Итоговая цена"
  // show a real suggested number instead of an empty field the owner has to
  // fill in by hand. Only meaningful once there's a full set of inputs to
  // price against; adjustment fields are optional (an unset adjustment just
  // previews the plain tariff price).
  const adultsCount = (guestsCount === '' ? 1 : guestsCount) - children.length
  const previewEnabled =
    opened && hasRatePlan && isManual && unitId != null && Boolean(checkIn) && Boolean(checkOut)
  const { data: pricePreview } = useV1RatePlansPricePreviewRetrieve(
    Number(ratePlanId),
    {
      unit_id: Number(unitId),
      check_in: checkIn ?? '',
      check_out: checkOut ?? '',
      adults_count: Math.max(adultsCount, 1),
      child_ages: children.length ? children.join(',') : undefined,
      price_adjustment_type: adjustmentValue !== '' ? adjustmentType : undefined,
      price_adjustment_value: adjustmentValue !== '' ? Number(adjustmentValue) : undefined,
    },
    { query: { enabled: previewEnabled } },
  )
  useSyncEffect([pricePreview?.total_price], () => {
    if (pricePreview && !priceTouched) {
      setTotalPrice(Number(pricePreview.total_price))
    }
  })

  const { data: guestSearchData, isFetching: isGuestSearching } = useV1GuestsList(
    { search: guestSearch, page: 1 },
    { query: { enabled: opened && guestMode === 'search' && guestSearch.trim().length > 0 } },
  )
  const guestResults = guestSearchData?.results ?? []

  const createGuestMutation = useV1GuestsCreate()
  const createBookingMutation = useCreateBooking()
  const isSubmitting = createGuestMutation.isPending || createBookingMutation.isPending

  const hasGuest = guestMode === 'search' ? selectedGuestId != null : Boolean(newFirstName && newLastName && newEmail && newPhone)
  const earlyCheckinNeedsHours = requestedEarlyCheckin && checkinOptions?.early_checkin.mode === EarlyLateModeEnum.hourly
  const lateCheckoutNeedsHours = requestedLateCheckout && checkinOptions?.late_checkout.mode === EarlyLateModeEnum.hourly
  const canSubmit =
    unitId != null &&
    Boolean(range[0]) &&
    Boolean(range[1]) &&
    hasGuest &&
    (!effectiveIsManual || hasRatePlan || totalPrice !== '') &&
    (!earlyCheckinNeedsHours || earlyCheckinHours !== '') &&
    (!lateCheckoutNeedsHours || lateCheckoutHours !== '')

  const handleSubmit = async () => {
    if (!canSubmit || !unitId || !range[0] || !range[1]) return
    try {
      let guestId = selectedGuestId
      if (guestMode === 'new') {
        const guest = await createGuestMutation.mutateAsync({
          data: { first_name: newFirstName, last_name: newLastName, email: newEmail, phone: newPhone },
        })
        guestId = guest.id
      }
      if (!guestId) return

      // The backend always derives guests_count from guests.length, so extra
      // adult headcount beyond the main guest needs its own (nameless for
      // now) slots here to be reflected — those show up afterwards as
      // "missing guest data" prompts, same as any other unnamed slot.
      const extraAdults = Math.max((guestsCount === '' ? 1 : guestsCount) - 1 - children.length, 0)
      const guests = [
        { guest_id: guestId },
        ...Array.from({ length: extraAdults }, () => ({})),
        ...children.map((age) => ({ child_age: age })),
      ]

      const created = await createBookingMutation.mutateAsync({
        data: {
          unit: Number(unitId),
          rate_plan: ratePlanId ? Number(ratePlanId) : undefined,
          guests,
          check_in: range[0],
          check_out: range[1],
          guests_count: guestsCount === '' ? undefined : guestsCount,
          comment: comment.trim() ? comment.trim() : undefined,
          // Omitted (not false) when left on — true is already the model
          // default, so this keeps the payload minimal and matches the
          // other optional booleans below.
          auto_send_guest_emails: autoSendGuestEmails ? undefined : false,
          is_manual: effectiveIsManual,
          price_adjustment_type: effectiveIsManual && hasRatePlan && adjustmentValue !== '' ? adjustmentType : undefined,
          price_adjustment_value:
            effectiveIsManual && hasRatePlan && adjustmentValue !== '' ? String(adjustmentValue) : undefined,
          total_price: effectiveIsManual && totalPrice !== '' ? String(totalPrice) : undefined,
          requested_early_checkin: requestedEarlyCheckin || undefined,
          early_checkin_hours: requestedEarlyCheckin && earlyCheckinHours !== '' ? earlyCheckinHours : undefined,
          requested_late_checkout: requestedLateCheckout || undefined,
          late_checkout_hours: requestedLateCheckout && lateCheckoutHours !== '' ? lateCheckoutHours : undefined,
        },
      })
      notifications.show({
        color: 'green',
        message: t('bookings.form.createdMessage', { number: created.booking_number }),
      })
      onCreated?.()
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.form.title')} size="md">
      <Stack gap="sm">
        <Select
          label={t('bookings.form.unitLabel')}
          placeholder={t('bookings.form.unitPlaceholder')}
          data={unitOptions}
          value={unitId}
          onChange={(value) => {
            setUnitId(value)
            setRatePlanId(null)
            const newUnit = unitsData?.results.find((u) => String(u.id) === value)
            const newTotalCapacity = (newUnit?.adult_capacity ?? 1) + (newUnit?.child_capacity ?? 0)
            setChildren((prev) => prev.slice(0, Math.max(newTotalCapacity - 1, 0)))
          }}
          searchable
          required
        />
        <Select
          label={t('bookings.form.ratePlanLabel')}
          placeholder={t('bookings.form.ratePlanPlaceholder')}
          data={ratePlanOptions}
          value={ratePlanId}
          onChange={(value) => {
            setRatePlanId(value)
            setPriceTouched(false)
          }}
          disabled={!unitId}
          searchable
          clearable
        />
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={`${t('bookings.form.checkInLabel')} — ${t('bookings.form.checkOutLabel')}`}
          description={hasRatePlan ? t('bookings.form.datesLimitedToPricedHint') : undefined}
          value={range}
          onChange={setRange}
          excludeDate={excludeDate}
          disabled={!unitId}
        />

        {checkinOptions?.early_checkin.available && (
          <Stack gap={4}>
            <Checkbox
              label={t('bookings.form.earlyCheckinLabel')}
              checked={requestedEarlyCheckin}
              onChange={(event) => setRequestedEarlyCheckin(event.currentTarget.checked)}
              description={
                checkinOptions.early_checkin.estimated_fee != null
                  ? t('bookings.form.estimatedFeeHint', {
                      amount: formatMoney(checkinOptions.early_checkin.estimated_fee, selectedUnit?.currency),
                    })
                  : undefined
              }
            />
            {requestedEarlyCheckin && checkinOptions.early_checkin.mode === EarlyLateModeEnum.hourly && (
              <NumberInput
                label={t('bookings.form.hoursLabel')}
                value={earlyCheckinHours}
                onChange={(value) => setEarlyCheckinHours(value === '' ? '' : Number(value))}
                min={1}
                required
              />
            )}
          </Stack>
        )}

        {checkinOptions?.late_checkout.available && (
          <Stack gap={4}>
            <Checkbox
              label={t('bookings.form.lateCheckoutLabel')}
              checked={requestedLateCheckout}
              onChange={(event) => setRequestedLateCheckout(event.currentTarget.checked)}
              description={
                checkinOptions.late_checkout.estimated_fee != null
                  ? t('bookings.form.estimatedFeeHint', {
                      amount: formatMoney(checkinOptions.late_checkout.estimated_fee, selectedUnit?.currency),
                    })
                  : undefined
              }
            />
            {requestedLateCheckout && checkinOptions.late_checkout.mode === EarlyLateModeEnum.hourly && (
              <NumberInput
                label={t('bookings.form.hoursLabel')}
                value={lateCheckoutHours}
                onChange={(value) => setLateCheckoutHours(value === '' ? '' : Number(value))}
                min={1}
                required
              />
            )}
          </Stack>
        )}

        <NumberInput
          label={t('bookings.form.guestsCountLabel')}
          description={selectedUnit ? t('bookings.form.capacityHint', { total: unitTotalCapacity, child: unitChildCapacity }) : undefined}
          value={guestsCount}
          onChange={(value) => setGuestsCount(value === '' ? '' : Number(value))}
          min={1 + children.length}
          max={maxGuestsCount}
          disabled={!unitId}
        />

        <Stack gap={4}>
            <Group justify="space-between">
              <Text fw={500} size="sm">
                {t('bookings.form.childrenSectionLabel')}
              </Text>
              <Button
                size="compact-xs"
                variant="subtle"
                leftSection={<IconPlus size={12} />}
                onClick={() => setChildren((prev) => [...prev, 0])}
                disabled={childrenAtCapacity}
              >
                {t('bookings.form.addChildButton')}
              </Button>
            </Group>
            {children.map((age, index) => (
              <Group key={index} gap="xs" wrap="nowrap">
                <Select
                  data={childAgeOptions}
                  value={String(age)}
                  onChange={(value) =>
                    setChildren((prev) => prev.map((a, i) => (i === index ? Number(value) : a)))
                  }
                  style={{ flex: 1 }}
                  allowDeselect={false}
                />
                <ActionIcon
                  variant="subtle"
                  color="red"
                  onClick={() => setChildren((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={t('bookings.form.removeChildButton')}
                >
                  <IconX size={14} />
                </ActionIcon>
              </Group>
            ))}
        </Stack>

        <Text fw={500} size="sm" mt="xs">
          {t('bookings.form.guestModeLabel')}
        </Text>
        <SegmentedControl
          value={guestMode}
          onChange={(value) => setGuestMode(value as GuestMode)}
          data={[
            { value: 'search', label: t('bookings.form.guestModeSearch') },
            { value: 'new', label: t('bookings.form.guestModeNew') },
          ]}
        />

        {guestMode === 'search' ? (
          <Combobox
            store={combobox}
            onOptionSubmit={(value) => {
              const guest = guestResults.find((g) => String(g.id) === value)
              if (guest) {
                setSelectedGuestId(guest.id)
                setSelectedGuestLabel(`${guest.full_name} · ${guest.phone}`)
              }
              combobox.closeDropdown()
            }}
          >
            <Combobox.Target>
              <TextInput
                placeholder={t('bookings.form.guestSearchPlaceholder')}
                value={selectedGuestId != null ? selectedGuestLabel : guestSearch}
                onChange={(event) => {
                  setSelectedGuestId(null)
                  setSelectedGuestLabel('')
                  setGuestSearch(event.currentTarget.value)
                  combobox.openDropdown()
                }}
                onFocus={() => combobox.openDropdown()}
                rightSection={isGuestSearching ? <Text size="xs">…</Text> : null}
              />
            </Combobox.Target>
            <Combobox.Dropdown>
              <Combobox.Options>
                {guestResults.length === 0 ? (
                  <Combobox.Empty>{t('bookings.form.guestSearchNoResults')}</Combobox.Empty>
                ) : (
                  guestResults.map((guest) => (
                    <Combobox.Option value={String(guest.id)} key={guest.id}>
                      {guest.full_name} · {guest.phone}
                    </Combobox.Option>
                  ))
                )}
              </Combobox.Options>
            </Combobox.Dropdown>
          </Combobox>
        ) : (
          <Stack gap="xs">
            <Group grow>
              <TextInput
                label={t('bookings.form.firstNameLabel')}
                value={newFirstName}
                onChange={(event) => setNewFirstName(event.currentTarget.value)}
                required
              />
              <TextInput
                label={t('bookings.form.lastNameLabel')}
                value={newLastName}
                onChange={(event) => setNewLastName(event.currentTarget.value)}
                required
              />
            </Group>
            <Group grow>
              <TextInput
                label={t('bookings.form.emailLabel')}
                value={newEmail}
                onChange={(event) => setNewEmail(event.currentTarget.value)}
                required
              />
              <PhoneInput label={t('bookings.form.phoneLabel')} value={newPhone} onChange={setNewPhone} required />
            </Group>
          </Stack>
        )}

        <Textarea
          label={t('bookings.form.commentLabel')}
          value={comment}
          onChange={(event) => setComment(event.currentTarget.value)}
          autosize
          minRows={2}
        />

        <Switch
          label={t('bookings.form.autoSendGuestEmailsLabel')}
          checked={autoSendGuestEmails}
          onChange={(event) => setAutoSendGuestEmails(event.currentTarget.checked)}
        />

        {hasRatePlan && (
          <Checkbox
            label={t('bookings.form.manualPriceToggle')}
            checked={isManual}
            onChange={(event) => {
              setIsManual(event.currentTarget.checked)
              if (event.currentTarget.checked) setPriceTouched(false)
            }}
          />
        )}

        {effectiveIsManual && hasRatePlan && (
          <Group grow align="flex-end">
            <Select
              label={t('bookings.form.adjustmentTypeLabel')}
              data={[
                { value: GuaranteePrepaymentTypeEnum.percent, label: t('bookings.form.adjustmentTypePercent') },
                { value: GuaranteePrepaymentTypeEnum.fixed, label: t('bookings.form.adjustmentTypeFixed') },
              ]}
              value={adjustmentType}
              onChange={(value) => value && setAdjustmentType(value as GuaranteePrepaymentTypeEnum)}
            />
            <NumberInput
              label={t('bookings.form.adjustmentValueLabel')}
              value={adjustmentValue}
              onChange={(value) => setAdjustmentValue(value === '' ? '' : Number(value))}
              decimalScale={2}
              suffix={
                adjustmentType === GuaranteePrepaymentTypeEnum.fixed
                  ? selectedUnit
                    ? ` ${currencySymbol(selectedUnit.currency)}`
                    : undefined
                  : ' %'
              }
            />
          </Group>
        )}

        {effectiveIsManual && (
          <NumberInput
            label={t('bookings.form.totalPriceLabel')}
            description={
              !hasRatePlan ? t('bookings.form.totalPriceRequiredHint') : t('bookings.form.totalPriceEditableHint')
            }
            value={totalPrice}
            onChange={(value) => {
              setPriceTouched(true)
              setTotalPrice(value === '' ? '' : Number(value))
            }}
            min={0}
            decimalScale={2}
            suffix={selectedUnit ? ` ${currencySymbol(selectedUnit.currency)}` : undefined}
            required={!hasRatePlan}
          />
        )}

        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit} loading={isSubmitting}>
            {t('bookings.form.submitButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
