import {
  ActionIcon,
  Alert,
  Anchor,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Collapse,
  Divider,
  Group,
  Loader,
  LoadingOverlay,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core'
import {
  ApiError,
  EarlyLateModeEnum,
  getWidgetBookingsRetrieveUrl,
  httpClient,
  useWidgetBookingsCreate,
  useWidgetBookingsPayCreate,
  useWidgetConfigRetrieve,
  useWidgetHotelsList,
  useWidgetUnitsList,
  useWidgetUnitsRetrieve,
  type WidgetBookingResult,
  type WidgetHotel,
  type WidgetUnit,
} from '@innos/api'
import { useMediaQuery } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import {
  IconAlertCircle,
  IconArrowLeft,
  IconBuildingSkyscraper,
  IconCalendar,
  IconCircleCheck,
  IconCircleX,
  IconFlame,
  IconUser,
} from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWidgetPortalTarget } from './PortalTargetContext'
import { extractErrorMessage } from './shared/error'
import { formatMoney } from './shared/currency'
import { daysBetween, formatDateRu } from './shared/date'
import { useSyncEffect } from './shared/useSyncEffect'
import { PhoneInput } from './shared/PhoneInput'
import { useWidgetAvailability } from './useWidgetAvailability'
import { WidgetDateRangeField } from './WidgetDateRangeField'
import { WidgetGuestsPicker } from './WidgetGuestsPicker'
import { WidgetImageLightbox } from './WidgetImageLightbox'
import { WidgetPhotoCarousel } from './WidgetPhotoCarousel'

type BookingModalStep = 'search' | 'details' | 'awaitingPayment' | 'created' | 'canceled'

// Payment is a same-window-can't-embed situation on principle — the widget can
// live on any third-party site, and a bank's checkout page can never know
// where to redirect the guest back to. So payment_url opens in its own tab
// (window.open, never a redirect) and this polls the booking's own status
// instead of relying on a return URL or postMessage. Works regardless of what
// happens in that tab (closed early, paid via QR on a phone, etc).
const BOOKING_STATUS_POLL_INTERVAL_MS = 2500

interface WidgetBookingModalProps {
  widgetKey: string
  opened: boolean
  onClose: () => void
  /** Preset from the catalog card's "Посмотреть даты" — results are filtered to this one unit. */
  unitId?: number
  initialDateRange?: [string | null, string | null]
  initialAdults?: number
  initialChildAges?: number[]
  initialEarlyCheckin?: boolean
  initialLateCheckout?: boolean
}

interface PricingBreakdown {
  total: number
  serviceFeeAmount: number
  depositAmount: number
  dueAtCheckIn: number
  earlyCheckinFee: number
  lateCheckoutFee: number
  additionalServicesFee: number
}

interface PricingBreakdownFees {
  earlyCheckinFee?: number
  lateCheckoutFee?: number
  /**
   * Optional paid services, priced client-side (price * nights, mirroring
   * services.utils.attach_additional_services). Deliberately excluded from
   * the commission base below — the backend computes service_fee_amount from
   * total_price BEFORE attach_additional_services adds these on, so the
   * service fee never taxes them.
   */
  additionalServicesFee?: number
  /** The real `Payment.amount` once requested — authoritative, replaces the estimate below entirely. */
  serviceFeeAmountOverride?: number
}

// service_fee_amount/guarantee_notice are already computed on the unit by the
// public API once start_date/end_date are in the request — no need to wait
// for booking creation to show the breakdown, it's the same numbers either
// way. The service fee itself is `platform_commission.calculate_commission(
// total_price)` server-side (percent-of-total, optionally plus a fixed
// component) — NOT the base fee plus the raw early/late-checkin surcharge,
// so it has to be re-derived from the known percentage (base fee / base
// price) applied to the new total, not just added on top. This is exact
// when the owner's commission has no fixed component (the field's default)
// and a reasonable estimate otherwise — once `serviceFeeAmountOverride` is
// available (the real `Payment.amount` from requesting payment), it takes
// over and the estimate no longer matters.
function getPricingBreakdown(unit: WidgetUnit, fees: PricingBreakdownFees = {}): PricingBreakdown {
  const guarantee = unit.guarantee_notice as { required?: boolean; amount?: string } | null
  const depositAmount = guarantee?.required ? Number(guarantee.amount ?? 0) : 0
  const earlyCheckinFee = fees.earlyCheckinFee ?? 0
  const lateCheckoutFee = fees.lateCheckoutFee ?? 0
  const additionalServicesFee = fees.additionalServicesFee ?? 0
  const basePrice = Number(unit.price_for_period ?? 0)
  const baseServiceFee = Number(unit.service_fee_amount ?? 0)
  // The commission base is room price + early/late-checkin fees only — see
  // PricingBreakdownFees.additionalServicesFee for why paid extras stay out.
  const commissionBase = basePrice + earlyCheckinFee + lateCheckoutFee
  const estimatedServiceFee =
    basePrice > 0 ? (baseServiceFee / basePrice) * commissionBase : baseServiceFee
  const serviceFeeAmount = fees.serviceFeeAmountOverride ?? estimatedServiceFee
  const total = commissionBase + additionalServicesFee
  const dueAtCheckIn = Math.max(total - serviceFeeAmount - depositAmount, 0)
  return {
    total,
    serviceFeeAmount,
    depositAmount,
    dueAtCheckIn,
    earlyCheckinFee,
    lateCheckoutFee,
    additionalServicesFee,
  }
}

// Only meaningful for mode=fixed — hourly mode has no rate exposed pre-submit
// (see getPricingBreakdown's fee-override comment), so it estimates as 0
// until the real early_checkin_fee/late_checkout_fee comes back on the
// created booking. Shared between the unit list cards (so "от X ₽" already
// reflects an active toggle) and the details step.
function computeFeeEstimates(unit: WidgetUnit, earlyCheckin: boolean, lateCheckout: boolean) {
  const earlyOption = unit.checkin_options?.early_checkin
  const lateOption = unit.checkin_options?.late_checkout
  return {
    earlyCheckinFee:
      earlyCheckin && earlyOption?.mode === EarlyLateModeEnum.fixed
        ? Number(earlyOption.estimated_fee ?? 0)
        : 0,
    lateCheckoutFee:
      lateCheckout && lateOption?.mode === EarlyLateModeEnum.fixed
        ? Number(lateOption.estimated_fee ?? 0)
        : 0,
  }
}

// This modal is the guest-facing booking flow (search → guest details → real
// creation, optionally payment) — deliberately uses ONLY our own fixed
// Mantine styling, no widget theme. The widget theme exists to blend the
// small search/catalog surface into the host page; the actual transaction
// is a sales/checkout surface real customers use, not a settings screen —
// bigger type, generous spacing, money called out in green throughout.
export function WidgetBookingModal({
  widgetKey,
  opened,
  onClose,
  unitId,
  initialDateRange,
  initialAdults,
  initialChildAges,
  initialEarlyCheckin,
  initialLateCheckout,
}: WidgetBookingModalProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')
  const portalTarget = useWidgetPortalTarget()
  const contentRef = useRef<HTMLDivElement>(null)

  const [step, setStep] = useState<BookingModalStep>('search')
  const [dateRange, setDateRange] = useState<[string | null, string | null]>(
    initialDateRange ?? [null, null],
  )
  const [adults, setAdults] = useState(initialAdults ?? 2)
  const [childAges, setChildAges] = useState<number[]>(initialChildAges ?? [])
  const [earlyCheckin, setEarlyCheckin] = useState(initialEarlyCheckin ?? false)
  const [lateCheckout, setLateCheckout] = useState(initialLateCheckout ?? false)
  const [earlyCheckinHours, setEarlyCheckinHours] = useState<number | ''>('')
  const [lateCheckoutHours, setLateCheckoutHours] = useState<number | ''>('')
  const [selectedUnit, setSelectedUnit] = useState<WidgetUnit | null>(null)
  const [selectedRatePlanId, setSelectedRatePlanId] = useState<number | null>(null)
  const [additionalServiceIds, setAdditionalServiceIds] = useState<number[]>([])
  const [detailsLightboxIndex, setDetailsLightboxIndex] = useState<number | null>(null)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [legalConsent, setLegalConsent] = useState(false)
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [payError, setPayError] = useState<string | null>(null)
  const [booking, setBooking] = useState<WidgetBookingResult | null>(null)
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null)
  const [paymentAmount, setPaymentAmount] = useState<number | null>(null)

  const [checkIn, checkOut] = dateRange
  const canSearch = Boolean(checkIn && checkOut)
  const capacity = adults + childAges.length

  const configQuery = useWidgetConfigRetrieve(widgetKey)
  const availability = useWidgetAvailability(widgetKey, {
    unitId,
    enabled: opened && step === 'search',
    checkIn,
    checkOut,
    earlyCheckin,
    lateCheckout,
    onSelectionInvalid: () => setDateRange([null, null]),
  })

  const hotelsQuery = useWidgetHotelsList(widgetKey)
  const unitsQuery = useWidgetUnitsList(
    widgetKey,
    {
      id__in: unitId ? [unitId] : undefined,
      start_date: checkIn ?? undefined,
      end_date: checkOut ?? undefined,
      capacity,
      early_checkin: earlyCheckin || undefined,
      late_checkout: lateCheckout || undefined,
    },
    { query: { enabled: opened && step === 'search' && canSearch } },
  )

  // Re-fetched (not reused from the search-step snapshot) once a rate plan is
  // explicitly picked — price_for_period/services/checkin_options all depend
  // on which rate plan is in play, and the list-step unit only reflects the
  // cheapest one. Falls back to the search-step snapshot while this loads so
  // the details step never renders empty.
  const unitDetailQuery = useWidgetUnitsRetrieve(
    widgetKey,
    selectedUnit?.id ?? 0,
    {
      start_date: checkIn ?? undefined,
      end_date: checkOut ?? undefined,
      rate_plan_id: selectedRatePlanId ?? undefined,
    },
    { query: { enabled: opened && step === 'details' && Boolean(selectedUnit) } },
  )
  const detailsUnit = unitDetailQuery.data ?? selectedUnit

  const createMutation = useWidgetBookingsCreate()
  const payMutation = useWidgetBookingsPayCreate()

  // No generated query param support for `token` on the retrieve endpoint
  // (schema gap, same class as the earlier embed_code/regenerate_key ones) —
  // call httpClient directly with the token appended to the URL by hand.
  const bookingStatusQuery = useQuery({
    queryKey: ['widgetBookingStatus', widgetKey, booking?.id, booking?.guest_access_token],
    queryFn: () =>
      httpClient<WidgetBookingResult>(
        `${getWidgetBookingsRetrieveUrl(widgetKey, booking!.id)}?token=${encodeURIComponent(booking!.guest_access_token ?? '')}`,
      ),
    enabled: step === 'awaitingPayment' && Boolean(booking),
    refetchInterval: BOOKING_STATUS_POLL_INTERVAL_MS,
  })

  useSyncEffect([step, bookingStatusQuery.data], () => {
    const polledStatus = bookingStatusQuery.data?.status
    if (step !== 'awaitingPayment' || !polledStatus || polledStatus === 'awaiting_payment') return

    setBooking(bookingStatusQuery.data ?? null)
    setStep(polledStatus === 'canceled' ? 'canceled' : 'created')
  })

  // Mantine's Modal scrolls its own `.mantine-Modal-content` (not the page),
  // and that scroll position is preserved across a step change by default —
  // most noticeable on mobile, where picking a unit card near the bottom of
  // a long "search" results list left the "details" step opening mid-scroll
  // instead of at its own top.
  useSyncEffect([step], () => {
    contentRef.current?.closest<HTMLElement>('.mantine-Modal-content')?.scrollTo({ top: 0 })
  })

  const blockedByDomains = [hotelsQuery.error, unitsQuery.error].some(
    (error) => error instanceof ApiError && error.status === 403,
  )

  // Only units actually bookable for these dates/capacity — price_for_period
  // is null when the unit has no valid rate plan for the range at all, and
  // there's nothing useful a guest can do with an unbookable result card.
  const units = (unitsQuery.data ?? []).filter((unit) => unit.price_for_period != null)
  const hotels = hotelsQuery.data ?? []
  const isLoadingResults = unitsQuery.isLoading || unitsQuery.isFetching

  // One card per (unit, rate plan) when a unit has several eligible plans for
  // these dates — the guest picks a plan by picking a card, no in-card
  // selector needed. Sorted cheapest-first across ALL cards (not grouped by
  // unit) so the best overall deal always leads; index 0 gets the "best
  // price" badge. price_for_period from eligible_rate_plans/rate_plan is
  // already known synchronously from the list response — no extra fetch
  // needed just to sort.
  const resultCards = units
    .flatMap((unit) => {
      if (unit.eligible_rate_plans.length > 1) {
        return unit.eligible_rate_plans.map((plan) => ({
          unit,
          ratePlanId: plan.id,
          priceForPeriod: Number(plan.price_for_period),
        }))
      }
      return [
        {
          unit,
          ratePlanId: unit.rate_plan?.id ?? null,
          priceForPeriod: Number(unit.price_for_period ?? 0),
        },
      ]
    })
    .sort((a, b) => a.priceForPeriod - b.priceForPeriod)

  const resetState = () => {
    setStep('search')
    setSelectedUnit(null)
    setSelectedRatePlanId(null)
    setAdditionalServiceIds([])
    setFirstName('')
    setLastName('')
    setEmail('')
    setPhone('')
    setLegalConsent(false)
    setDetailsError(null)
    setPayError(null)
    setBooking(null)
    setPaymentUrl(null)
    setPaymentAmount(null)
    setEarlyCheckinHours('')
    setLateCheckoutHours('')
    setDetailsLightboxIndex(null)
    createMutation.reset()
    payMutation.reset()
  }

  const handleClose = () => {
    resetState()
    onClose()
  }

  const handleSelectUnit = (unit: WidgetUnit, ratePlanId: number | null) => {
    setSelectedUnit(unit)
    setSelectedRatePlanId(ratePlanId)
    setAdditionalServiceIds([])
    setEarlyCheckinHours('')
    setLateCheckoutHours('')
    setDetailsLightboxIndex(null)
    setStep('details')
  }

  // Optional services depend on the rate plan (get_unit_services_breakdown is
  // keyed off it) — a service picked under one plan may not even be listed
  // under another, so switching plans drops the selection instead of leaving
  // stale ids in additional_service_ids.
  const handleRatePlanChange = (value: string | null) => {
    setSelectedRatePlanId(value ? Number(value) : null)
    setAdditionalServiceIds([])
  }

  // Availability was already enforced by the search-step filters
  // (early_checkin=true/late_checkout=true on the units query), so reaching
  // this step means the toggled-on option is honorable for this exact unit —
  // checkin_options just tells us *how* (fixed fee vs. hourly, needing an
  // hours input) rather than whether.
  const earlyCheckinOption = detailsUnit?.checkin_options?.early_checkin
  const lateCheckoutOption = detailsUnit?.checkin_options?.late_checkout
  const earlyCheckinHoursNeeded =
    earlyCheckin && earlyCheckinOption?.mode === EarlyLateModeEnum.hourly
  const lateCheckoutHoursNeeded =
    lateCheckout && lateCheckoutOption?.mode === EarlyLateModeEnum.hourly

  const canSubmitDetails =
    Boolean(firstName.trim() && lastName.trim() && email.trim() && phone.trim()) &&
    legalConsent &&
    (!earlyCheckinHoursNeeded || earlyCheckinHours !== '') &&
    (!lateCheckoutHoursNeeded || lateCheckoutHours !== '')

  const nights = checkIn && checkOut ? daysBetween(checkIn, checkOut) : 0
  const optionalServices = detailsUnit?.services.optional ?? []
  // price * nights per selected optional service, mirroring
  // services.utils.attach_additional_services exactly.
  const additionalServicesFee = optionalServices
    .filter((service) => additionalServiceIds.includes(service.id))
    .reduce((sum, service) => sum + Number(service.price) * nights, 0)

  // Pre-creation: best-effort estimate (only known for mode=fixed). Once the
  // booking exists, its own early_checkin_fee/late_checkout_fee are
  // authoritative and replace the estimate for the payment/created steps.
  const feeEstimate = detailsUnit
    ? computeFeeEstimates(detailsUnit, earlyCheckin, lateCheckout)
    : null
  const breakdown = detailsUnit
    ? getPricingBreakdown(detailsUnit, {
        earlyCheckinFee:
          booking?.early_checkin_fee != null
            ? Number(booking.early_checkin_fee)
            : feeEstimate?.earlyCheckinFee,
        lateCheckoutFee:
          booking?.late_checkout_fee != null
            ? Number(booking.late_checkout_fee)
            : feeEstimate?.lateCheckoutFee,
        // No dedicated field on WidgetBookingResult for this — additionalServiceIds
        // is frozen once submitted (no UI to change it past this point), so the
        // client-side total stays correct through the payment/created steps too.
        additionalServicesFee,
        serviceFeeAmountOverride: paymentAmount ?? undefined,
      })
    : null

  const handleSubmitDetails = async () => {
    if (!selectedUnit || !checkIn || !checkOut || !canSubmitDetails || !breakdown) return
    setDetailsError(null)
    try {
      const created = await createMutation.mutateAsync({
        widgetKey,
        data: {
          unit: selectedUnit.id,
          check_in: checkIn,
          check_out: checkOut,
          guests_count: capacity,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim(),
          phone,
          children: childAges,
          requested_early_checkin: earlyCheckin || undefined,
          early_checkin_hours:
            earlyCheckin && earlyCheckinHours !== '' ? earlyCheckinHours : undefined,
          requested_late_checkout: lateCheckout || undefined,
          late_checkout_hours:
            lateCheckout && lateCheckoutHours !== '' ? lateCheckoutHours : undefined,
          rate_plan_id: selectedRatePlanId ?? undefined,
          additional_service_ids:
            additionalServiceIds.length > 0 ? additionalServiceIds : undefined,
        },
      })
      setBooking(created)

      if (breakdown.serviceFeeAmount > 0) {
        setStep('awaitingPayment')
        await requestPayment(created)
      } else {
        setStep('created')
      }
    } catch (error) {
      setDetailsError(extractErrorMessage(error, t))
    }
  }

  const requestPayment = async (target: WidgetBookingResult) => {
    setPayError(null)
    try {
      const payment = await payMutation.mutateAsync({
        widgetKey,
        id: target.id,
        data: { token: target.guest_access_token ?? undefined },
      })
      setPaymentAmount(Number(payment.amount))
      if (payment.payment_url) {
        setPaymentUrl(payment.payment_url)
        window.open(payment.payment_url, '_blank')
      }
    } catch (error) {
      setPayError(extractErrorMessage(error, t))
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      size="xl"
      centered
      radius="lg"
      className="widget-fixed-surface"
      overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
      transitionProps={{ transition: 'pop', duration: 200 }}
      portalProps={{ target: portalTarget }}
      title={
        step === 'details' ? (
          <Group gap={6} wrap="nowrap">
            <ActionIcon
              variant="subtle"
              color="gray"
              size="lg"
              onClick={() => setStep('search')}
              aria-label={t('common.back')}
            >
              <IconArrowLeft size={20} />
            </ActionIcon>
            {t('widgets.booking.detailsTitle')}
          </Group>
        ) : (
          t(`widgets.booking.${step}Title`)
        )
      }
      styles={{ title: { fontSize: 22, fontWeight: 700, flex: 1 } }}
    >
      <div ref={contentRef}>
      {blockedByDomains ? (
        <Alert color="orange" icon={<IconAlertCircle size={16} />}>
          {t('widgets.form.embed.previewBlockedByDomains')}
        </Alert>
      ) : (
        <>
          {step === 'search' && (
            <Stack gap="md">
              <WidgetDateRangeField
                size="md"
                label={`${t('widgets.preview.checkInLabel')} — ${t('widgets.preview.checkOutLabel')}`}
                value={dateRange}
                onChange={setDateRange}
                excludeDate={availability.excludeDate}
                getDayProps={availability.getDayProps}
                showEarlyCheckin={Boolean(configQuery.data?.early_checkin_available)}
                earlyCheckin={earlyCheckin}
                onEarlyCheckinChange={setEarlyCheckin}
                showLateCheckout={Boolean(configQuery.data?.late_checkout_available)}
                lateCheckout={lateCheckout}
                onLateCheckoutChange={setLateCheckout}
              />

              <WidgetGuestsPicker
                adults={adults}
                onAdultsChange={setAdults}
                childAges={childAges}
                onChildAgesChange={setChildAges}
              />

              {!canSearch && (
                <Text size="sm" c="dimmed">
                  {t('widgets.booking.pickDatesHint')}
                </Text>
              )}

              {canSearch && (
                <Box pos="relative" mih={units.length > 0 ? undefined : 120}>
                  <LoadingOverlay visible={isLoadingResults} overlayProps={{ blur: 2 }} />

                  {!isLoadingResults && units.length === 0 && (
                    <Text size="sm" c="dimmed">
                      {t('widgets.booking.noAvailability')}
                    </Text>
                  )}

                  {units.length > 0 && (
                    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                      {resultCards.map(({ unit, ratePlanId }, index) => (
                        <BookingUnitCard
                          key={`${unit.id}-${ratePlanId ?? 'default'}`}
                          widgetKey={widgetKey}
                          unit={unit}
                          ratePlanId={ratePlanId}
                          hotel={hotels.find((h) => h.id === unit.hotel)}
                          checkIn={checkIn!}
                          checkOut={checkOut!}
                          earlyCheckin={earlyCheckin}
                          lateCheckout={lateCheckout}
                          isBestPrice={index === 0}
                          onSelect={handleSelectUnit}
                        />
                      ))}
                    </SimpleGrid>
                  )}
                </Box>
              )}
            </Stack>
          )}

          {step === 'details' && detailsUnit && breakdown && (
            <Stack gap="sm" pos="relative">
              <LoadingOverlay
                visible={
                  unitDetailQuery.isFetching || createMutation.isPending || payMutation.isPending
                }
                overlayProps={{ blur: 2 }}
              />
              <Card shadow="sm" radius="lg" padding="sm">
                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                  <WidgetPhotoCarousel
                    images={detailsUnit.images}
                    alt={detailsUnit.name}
                    height={isMobile ? 180 : 260}
                    onExpand={setDetailsLightboxIndex}
                  />
                  <Stack gap={6} justify="space-between">
                    <Stack gap={6}>
                      <Text fw={700} size="lg">
                        {detailsUnit.name}
                      </Text>
                      {detailsUnit.rate_plan && (
                        <Text size="md" fw={600} c="blue.7">
                          {t('widgets.booking.ratePlanLabel', { name: detailsUnit.rate_plan.name })}
                        </Text>
                      )}
                      {detailsUnit.effective_description && (
                        <Text size="md" lineClamp={5}>
                          {detailsUnit.effective_description}
                        </Text>
                      )}
                    </Stack>
                    <Stack gap={0}>
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                        {t('widgets.booking.pricingSectionTitle')}
                      </Text>
                      <MoneyText size="32px">
                        {formatMoney(breakdown.total, detailsUnit.currency)}
                      </MoneyText>
                      <Group gap={6} mt={4}>
                        <IconCalendar size={16} color="var(--mantine-color-dimmed)" />
                        <Text size="sm" fw={600}>
                          {t('widgets.booking.stayDates', {
                            checkIn: formatDateRu(checkIn!),
                            checkOut: formatDateRu(checkOut!),
                          })}
                        </Text>
                      </Group>
                    </Stack>
                  </Stack>
                </SimpleGrid>

                {detailsUnit.services.included.length > 0 && (
                  <>
                    <Divider
                      mt="xs"
                      mb={4}
                      label={t('widgets.booking.includedServicesTitle')}
                      labelPosition="left"
                    />
                    <Group gap={6} wrap="wrap">
                      {detailsUnit.services.included.map((service) => (
                        <Badge
                          key={service.id}
                          variant="light"
                          color="teal"
                          radius="xl"
                          size="lg"
                          leftSection={<IconCircleCheck size={13} />}
                          style={{ textTransform: 'none', fontWeight: 500 }}
                        >
                          {service.name}
                        </Badge>
                      ))}
                    </Group>
                  </>
                )}

                {earlyCheckinHoursNeeded && (
                  <NumberInput
                    mt="sm"
                    size="md"
                    label={t('widgets.booking.earlyCheckinHoursLabel')}
                    value={earlyCheckinHours}
                    onChange={(value) => setEarlyCheckinHours(value === '' ? '' : Number(value))}
                    min={1}
                    required
                  />
                )}
                {lateCheckoutHoursNeeded && (
                  <NumberInput
                    mt="sm"
                    size="md"
                    label={t('widgets.booking.lateCheckoutHoursLabel')}
                    value={lateCheckoutHours}
                    onChange={(value) => setLateCheckoutHours(value === '' ? '' : Number(value))}
                    min={1}
                    required
                  />
                )}
              </Card>

              <Card shadow="sm" radius="lg" padding="sm">
                <PriceBreakdownRows breakdown={breakdown} currency={detailsUnit.currency} />

                {detailsUnit.eligible_rate_plans.length > 1 && (
                  <Select
                    mt="sm"
                    size="md"
                    label={t('widgets.booking.ratePlanSelectLabel')}
                    data={detailsUnit.eligible_rate_plans.map((plan) => ({
                      value: String(plan.id),
                      label: `${plan.name} — ${formatMoney(plan.price_for_period, detailsUnit.currency)}`,
                    }))}
                    value={String(detailsUnit.rate_plan?.id ?? '')}
                    onChange={handleRatePlanChange}
                    allowDeselect={false}
                    comboboxProps={{ portalProps: { target: portalTarget } }}
                  />
                )}

                {optionalServices.length > 0 && (
                  <>
                    <Divider
                      mt="xs"
                      mb={4}
                      label={t('widgets.booking.optionalServicesTitle')}
                      labelPosition="left"
                    />
                    <Stack gap={6}>
                      {optionalServices.map((service) => (
                        <Checkbox
                          key={service.id}
                          checked={additionalServiceIds.includes(service.id)}
                          onChange={(event) => {
                            const checked = event.currentTarget.checked
                            setAdditionalServiceIds((current) =>
                              checked
                                ? [...current, service.id]
                                : current.filter((id) => id !== service.id),
                            )
                          }}
                          label={
                            <Group gap={6} wrap="nowrap">
                              <Text size="sm">{service.name}</Text>
                              <Text size="sm" c="dimmed">
                                {t('widgets.booking.perNight', {
                                  amount: formatMoney(service.price, detailsUnit.currency),
                                })}
                              </Text>
                            </Group>
                          }
                        />
                      ))}
                    </Stack>
                  </>
                )}
              </Card>

              <Group gap={8}>
                <ThemeIcon variant="light" color="blue" radius="xl" size={28}>
                  <IconUser size={16} />
                </ThemeIcon>
                <Text fw={700} size="md">
                  {t('widgets.booking.contactSectionTitle')}
                </Text>
              </Group>
              <Group grow>
                <TextInput
                  size="md"
                  label={t('widgets.booking.firstNameLabel')}
                  value={firstName}
                  onChange={(event) => setFirstName(event.currentTarget.value)}
                  required
                />
                <TextInput
                  size="md"
                  label={t('widgets.booking.lastNameLabel')}
                  value={lastName}
                  onChange={(event) => setLastName(event.currentTarget.value)}
                  required
                />
              </Group>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <TextInput
                  size="md"
                  label={t('widgets.booking.emailLabel')}
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                  required
                />
                <PhoneInput
                  label={t('widgets.booking.phoneLabel')}
                  value={phone}
                  onChange={setPhone}
                  required
                />
              </SimpleGrid>

              <Checkbox
                checked={legalConsent}
                onChange={(event) => setLegalConsent(event.currentTarget.checked)}
                label={
                  <Text size="sm">
                    {t('widgets.booking.legalConsentPrefix')}{' '}
                    <Anchor href="/privacy-policy" target="_blank" rel="noopener noreferrer">
                      {t('widgets.booking.privacyPolicyLinkText')}
                    </Anchor>{' '}
                    {t('widgets.booking.legalConsentAnd')}{' '}
                    <Anchor href="/personal-data-consent" target="_blank" rel="noopener noreferrer">
                      {t('widgets.booking.personalDataConsentLinkText')}
                    </Anchor>
                  </Text>
                }
              />

              {detailsError && (
                <Alert color="red" icon={<IconAlertCircle size={16} />}>
                  {detailsError}
                </Alert>
              )}

              <Stack gap={4} align="center" mt={4}>
                {breakdown.serviceFeeAmount > 0 && (
                  <Text size="sm">
                    {t('widgets.booking.payNowLabel')}:{' '}
                    <Text component="span" fw={700} c="green.7">
                      {formatMoney(breakdown.serviceFeeAmount, detailsUnit.currency)}
                    </Text>
                  </Text>
                )}
                <Button
                  size="md"
                  radius="xl"
                  fw={600}
                  onClick={handleSubmitDetails}
                  loading={createMutation.isPending}
                  disabled={!canSubmitDetails}
                  fullWidth={isMobile}
                  miw={220}
                >
                  {t('widgets.booking.bookButton')}
                </Button>
              </Stack>

              <WidgetImageLightbox
                images={detailsUnit.images}
                alt={detailsUnit.name}
                initialIndex={detailsLightboxIndex ?? 0}
                opened={detailsLightboxIndex !== null}
                onClose={() => setDetailsLightboxIndex(null)}
              />
            </Stack>
          )}

          {step === 'awaitingPayment' && booking && (
            <Stack gap="md" align="center" ta="center" py="lg">
              <Loader size="md" />
              <Text size="md">{t('widgets.booking.awaitingPaymentMessage')}</Text>

              {payError && (
                <Alert color="red" icon={<IconAlertCircle size={16} />} w="100%">
                  {payError}
                </Alert>
              )}

              <Group>
                {payError ? (
                  <Button
                    variant="default"
                    size="md"
                    radius="xl"
                    onClick={() => requestPayment(booking)}
                    loading={payMutation.isPending}
                  >
                    {t('widgets.booking.retryPaymentButton')}
                  </Button>
                ) : (
                  paymentUrl && (
                    <Button
                      variant="default"
                      size="md"
                      radius="xl"
                      onClick={() => window.open(paymentUrl, '_blank')}
                    >
                      {t('widgets.booking.reopenPaymentButton')}
                    </Button>
                  )
                )}
              </Group>
            </Stack>
          )}

          {step === 'canceled' && (
            <Stack gap="md" align="center" ta="center" py="lg">
              <ThemeIcon variant="light" color="red" radius="xl" size={84}>
                <IconCircleX size={44} />
              </ThemeIcon>
              <Text fw={700} size="xl">
                {t('widgets.booking.canceledMessage')}
              </Text>
              <Text size="sm" c="dimmed">
                {t('widgets.booking.canceledHint')}
              </Text>
              <Button variant="default" size="md" radius="xl" onClick={handleClose} mt="sm">
                {t('common.close')}
              </Button>
            </Stack>
          )}

          {step === 'created' && booking && breakdown && (
            <Stack gap="md" align="center" ta="center" py="sm">
              <ThemeIcon variant="light" color="green" radius="xl" size={84}>
                <IconCircleCheck size={44} />
              </ThemeIcon>
              <Text fw={700} size="xl">
                {t('widgets.booking.createdMessage')}
              </Text>
              <Text size="sm" c="dimmed">
                {t('widgets.booking.bookingNumberLabel')}: {booking.booking_number}
              </Text>

              <Card shadow="sm" radius="lg" padding="md" w="100%">
                <MoneyText size="xl">{formatMoney(breakdown.total, booking.currency)}</MoneyText>
                <PriceBreakdownRows breakdown={breakdown} currency={booking.currency} />
              </Card>

              {breakdown.depositAmount > 0 && (
                <Alert color="blue" icon={<IconAlertCircle size={16} />} w="100%">
                  <Text size="sm">
                    {t('widgets.booking.depositNotice', {
                      amount: formatMoney(breakdown.depositAmount, booking.currency),
                    })}
                  </Text>
                </Alert>
              )}

              <Button variant="default" size="md" radius="xl" onClick={handleClose} mt="sm">
                {t('common.close')}
              </Button>
            </Stack>
          )}
        </>
      )}
      </div>
    </Modal>
  )
}

function MoneyText({
  children,
  size = 'lg',
  ...props
}: {
  children: React.ReactNode
  size?: string
  mt?: number
}) {
  return (
    <Text fw={800} size={size} c="green.7" {...props}>
      {children}
    </Text>
  )
}

function PriceBreakdownRows({
  breakdown,
  currency,
}: {
  breakdown: PricingBreakdown
  currency: string
}) {
  const { t } = useTranslation()

  return (
    <Stack gap={4} mt={8} p="sm" className="widget-price-panel">
      <Collapse expanded={breakdown.serviceFeeAmount > 0}>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('widgets.booking.serviceFeeLabel')}
          </Text>
          <Text size="sm">{formatMoney(breakdown.serviceFeeAmount, currency)}</Text>
        </Group>
      </Collapse>
      <Collapse expanded={breakdown.earlyCheckinFee > 0}>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('widgets.preview.earlyCheckinLabel')}
          </Text>
          <Text size="sm">{formatMoney(breakdown.earlyCheckinFee, currency)}</Text>
        </Group>
      </Collapse>
      <Collapse expanded={breakdown.lateCheckoutFee > 0}>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('widgets.preview.lateCheckoutLabel')}
          </Text>
          <Text size="sm">{formatMoney(breakdown.lateCheckoutFee, currency)}</Text>
        </Group>
      </Collapse>
      <Collapse expanded={breakdown.additionalServicesFee > 0}>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('widgets.booking.additionalServicesFeeLabel')}
          </Text>
          <Text size="sm">{formatMoney(breakdown.additionalServicesFee, currency)}</Text>
        </Group>
      </Collapse>
      <Group justify="space-between">
        <Text size="sm" c="dimmed">
          {t('widgets.booking.depositLabel')}
        </Text>
        <Text size="sm">{formatMoney(breakdown.depositAmount, currency)}</Text>
      </Group>
      <Group justify="space-between">
        <Text size="sm" c="dimmed">
          {t('widgets.booking.dueAtCheckInLabel')}
        </Text>
        <Text size="sm">{formatMoney(breakdown.dueAtCheckIn, currency)}</Text>
      </Group>
    </Stack>
  )
}

interface BookingUnitCardProps {
  widgetKey: string
  unit: WidgetUnit
  /** null when the unit has exactly one eligible plan (or none) — nothing to disambiguate. */
  ratePlanId: number | null
  hotel?: WidgetHotel
  checkIn: string
  checkOut: string
  earlyCheckin: boolean
  lateCheckout: boolean
  isBestPrice: boolean
  onSelect: (unit: WidgetUnit, ratePlanId: number | null) => void
}

function BookingUnitCard({
  widgetKey,
  unit,
  ratePlanId,
  hotel,
  checkIn,
  checkOut,
  earlyCheckin,
  lateCheckout,
  isBestPrice,
  onSelect,
}: BookingUnitCardProps) {
  const { t } = useTranslation()
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  // The list response only carries price/services/rate_plan for ONE plan (the
  // cheapest) — a card standing in for a different plan (multi-plan units)
  // needs its own detail fetch to show that specific plan's price/included
  // services instead of silently reusing the cheapest one's numbers.
  const isAlternatePlan = ratePlanId != null && ratePlanId !== unit.rate_plan?.id
  const planDetailQuery = useWidgetUnitsRetrieve(
    widgetKey,
    unit.id,
    { start_date: checkIn, end_date: checkOut, rate_plan_id: ratePlanId ?? undefined },
    { query: { enabled: isAlternatePlan } },
  )
  const cardUnit = isAlternatePlan ? (planDetailQuery.data ?? unit) : unit
  const isLoading = isAlternatePlan && planDetailQuery.isLoading

  // "от X ₽" has to reflect an active early-checkin/late-checkout toggle —
  // otherwise the guest sees one number here and a higher one two clicks
  // later with no explanation.
  const breakdown = getPricingBreakdown(
    cardUnit,
    computeFeeEstimates(cardUnit, earlyCheckin, lateCheckout),
  )

  return (
    <>
      <Card
        radius="lg"
        padding="md"
        pos="relative"
        className="widget-ota-card widget-ota-card-hover"
      >
        <LoadingOverlay visible={isLoading} overlayProps={{ blur: 2 }} />
        <Box pos="relative">
          <WidgetPhotoCarousel
            images={cardUnit.images}
            alt={cardUnit.name}
            height={200}
            onExpand={setLightboxIndex}
          />
          {cardUnit.rate_plan && (
            <Badge
              size="lg"
              radius="sm"
              variant="filled"
              style={{
                position: 'absolute',
                bottom: 8,
                left: 8,
                backgroundColor: 'rgba(0, 0, 0, 0.68)',
              }}
            >
              {cardUnit.rate_plan.name}
            </Badge>
          )}
          {isBestPrice && (
            <Badge
              size="lg"
              radius="sm"
              variant="gradient"
              gradient={{ from: 'orange', to: 'red' }}
              leftSection={<IconFlame size={14} />}
              style={{ position: 'absolute', top: 8, left: 8 }}
            >
              {t('widgets.booking.bestPriceBadge')}
            </Badge>
          )}
        </Box>
        <Text fw={700} size="md" mt="sm">
          {cardUnit.name}
        </Text>
        {hotel && (
          <Group gap={6} mt={2} wrap="nowrap">
            <Avatar src={hotel.logo_url} radius="sm" size={18} color="blue">
              <IconBuildingSkyscraper size={11} />
            </Avatar>
            <Text size="sm" c="dimmed" truncate>
              {hotel.name}
            </Text>
          </Group>
        )}
        {cardUnit.effective_description && (
          <Text size="sm" c="dimmed" mt={4} lineClamp={2}>
            {cardUnit.effective_description}
          </Text>
        )}

        {isLoading ? (
          <Skeleton height={90} mt={8} />
        ) : (
          <>
            <MoneyText size="lg" mt={6}>
              {t('widgets.booking.fromPrice', {
                amount: formatMoney(breakdown.total, cardUnit.currency),
              })}
            </MoneyText>
            <Text size="sm" c="dimmed">
              {t('widgets.booking.stayDates', {
                checkIn: formatDateRu(checkIn),
                checkOut: formatDateRu(checkOut),
              })}
            </Text>

            {cardUnit.services.included.length > 0 && (
              <Group gap={6} wrap="wrap" mt={8}>
                {cardUnit.services.included.map((service) => (
                  <Badge
                    key={service.id}
                    variant="light"
                    color="teal"
                    radius="xl"
                    size="sm"
                    leftSection={<IconCircleCheck size={11} />}
                    style={{ textTransform: 'none', fontWeight: 500 }}
                  >
                    {service.name}
                  </Badge>
                ))}
              </Group>
            )}

            <PriceBreakdownRows breakdown={breakdown} currency={cardUnit.currency} />
          </>
        )}

        <Button
          size="md"
          radius="xl"
          fw={600}
          mt="md"
          fullWidth
          onClick={() => onSelect(cardUnit, ratePlanId)}
          disabled={isLoading}
        >
          {t('widgets.booking.bookButton')}
        </Button>
      </Card>
      <WidgetImageLightbox
        images={cardUnit.images}
        alt={cardUnit.name}
        initialIndex={lightboxIndex ?? 0}
        opened={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
      />
    </>
  )
}
