import { Alert, Avatar, Badge, Button, Card, Group, Modal, SimpleGrid, Skeleton, Stack, Text, TextInput } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import {
  ApiError,
  useWidgetBookingsCreate,
  useWidgetBookingsPayCreate,
  useWidgetHotelsList,
  useWidgetUnitsList,
  type WidgetBookingResult,
  type WidgetHotel,
  type WidgetUnit,
} from '@innos/api'
import { IconAlertCircle, IconBuildingSkyscraper, IconCircleCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { formatDateRu } from '../../shared/utils/date'
import { PhoneInput } from '../../shared/ui/PhoneInput'
import { WidgetGuestsPicker } from './WidgetGuestsPicker'
import { WidgetMediaImage } from './WidgetMediaImage'

type BookingModalStep = 'search' | 'details' | 'awaitingPayment' | 'created'

interface WidgetBookingModalProps {
  widgetKey: string
  opened: boolean
  onClose: () => void
  /** Preset from the catalog card's "Посмотреть даты" — results are filtered to this one unit. */
  unitId?: number
  initialDateRange?: [string | null, string | null]
  initialAdults?: number
  initialChildAges?: number[]
}

interface PricingBreakdown {
  total: number
  serviceFeeAmount: number
  depositAmount: number
  dueAtCheckIn: number
}

// service_fee_amount/guarantee_notice are already computed on the unit by the
// public API once start_date/end_date are in the request — no need to wait
// for booking creation to show the breakdown, it's the same numbers either way.
function getPricingBreakdown(unit: WidgetUnit): PricingBreakdown {
  const guarantee = unit.guarantee_notice as { required?: boolean; amount?: string } | null
  const depositAmount = guarantee?.required ? Number(guarantee.amount ?? 0) : 0
  const serviceFeeAmount = Number(unit.service_fee_amount ?? 0)
  const total = Number(unit.price_for_period ?? 0)
  const dueAtCheckIn = Math.max(total - serviceFeeAmount - depositAmount, 0)
  return { total, serviceFeeAmount, depositAmount, dueAtCheckIn }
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
}: WidgetBookingModalProps) {
  const { t } = useTranslation()

  const [step, setStep] = useState<BookingModalStep>('search')
  const [dateRange, setDateRange] = useState<[string | null, string | null]>(initialDateRange ?? [null, null])
  const [adults, setAdults] = useState(initialAdults ?? 2)
  const [childAges, setChildAges] = useState<number[]>(initialChildAges ?? [])
  const [selectedUnit, setSelectedUnit] = useState<WidgetUnit | null>(null)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [payError, setPayError] = useState<string | null>(null)
  const [booking, setBooking] = useState<WidgetBookingResult | null>(null)

  const [checkIn, checkOut] = dateRange
  const canSearch = Boolean(checkIn && checkOut)
  const capacity = adults + childAges.length

  const hotelsQuery = useWidgetHotelsList(widgetKey)
  const unitsQuery = useWidgetUnitsList(
    widgetKey,
    {
      id__in: unitId ? [unitId] : undefined,
      start_date: checkIn ?? undefined,
      end_date: checkOut ?? undefined,
      capacity,
    },
    { query: { enabled: opened && step === 'search' && canSearch } },
  )

  const createMutation = useWidgetBookingsCreate()
  const payMutation = useWidgetBookingsPayCreate()

  const blockedByDomains = [hotelsQuery.error, unitsQuery.error].some(
    (error) => error instanceof ApiError && error.status === 403,
  )

  const units = unitsQuery.data ?? []
  const hotels = hotelsQuery.data ?? []
  const isLoadingResults = unitsQuery.isLoading || unitsQuery.isFetching

  const resetState = () => {
    setStep('search')
    setSelectedUnit(null)
    setFirstName('')
    setLastName('')
    setEmail('')
    setPhone('')
    setDetailsError(null)
    setPayError(null)
    setBooking(null)
    createMutation.reset()
    payMutation.reset()
  }

  const handleClose = () => {
    resetState()
    onClose()
  }

  const handleSelectUnit = (unit: WidgetUnit) => {
    setSelectedUnit(unit)
    setStep('details')
  }

  const canSubmitDetails = Boolean(firstName.trim() && lastName.trim() && email.trim() && phone.trim())
  const breakdown = selectedUnit ? getPricingBreakdown(selectedUnit) : null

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
      setDetailsError(extractErrorMessage(error))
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
      if (payment.payment_url) {
        window.open(payment.payment_url, '_blank')
      }
    } catch (error) {
      setPayError(extractErrorMessage(error))
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      size="xl"
      centered
      radius="lg"
      overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}
      title={t(`widgets.booking.${step}Title`)}
      styles={{ title: { fontSize: 22, fontWeight: 700 } }}
    >
      {blockedByDomains ? (
        <Alert color="orange" icon={<IconAlertCircle size={16} />}>
          {t('widgets.form.embed.previewBlockedByDomains')}
        </Alert>
      ) : (
        <>
          {step === 'search' && (
            <Stack gap="md">
              <DatePickerInput
                type="range"
                size="md"
                valueFormat="DD.MM.YYYY"
                label={`${t('widgets.preview.checkInLabel')} — ${t('widgets.preview.checkOutLabel')}`}
                value={dateRange}
                onChange={setDateRange}
                minDate={new Date()}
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
                <>
                  {isLoadingResults && <Skeleton height={80} />}

                  {!isLoadingResults && units.length === 0 && (
                    <Text size="sm" c="dimmed">
                      {t('widgets.booking.noAvailability')}
                    </Text>
                  )}

                  {!isLoadingResults && units.length > 0 && (
                    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                      {units.map((unit) => (
                        <BookingUnitCard
                          key={unit.id}
                          unit={unit}
                          hotel={hotels.find((h) => h.id === unit.hotel)}
                          checkIn={checkIn!}
                          checkOut={checkOut!}
                          onSelect={() => handleSelectUnit(unit)}
                        />
                      ))}
                    </SimpleGrid>
                  )}
                </>
              )}
            </Stack>
          )}

          {step === 'details' && selectedUnit && breakdown && (
            <Stack gap="md">
              <Card withBorder radius="md" padding="md">
                <Text fw={700} size="lg">
                  {selectedUnit.name}
                </Text>
                <Text size="sm" c="dimmed">
                  {t('widgets.booking.stayDates', { checkIn: formatDateRu(checkIn!), checkOut: formatDateRu(checkOut!) })}
                </Text>
                <MoneyText size="xl" mt={6}>
                  {formatMoney(breakdown.total, selectedUnit.currency)}
                </MoneyText>
                <PriceBreakdownRows breakdown={breakdown} currency={selectedUnit.currency} />
              </Card>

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
              <TextInput
                size="md"
                label={t('widgets.booking.emailLabel')}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                required
              />
              <PhoneInput label={t('widgets.booking.phoneLabel')} value={phone} onChange={setPhone} required />

              {detailsError && (
                <Alert color="red" icon={<IconAlertCircle size={16} />}>
                  {detailsError}
                </Alert>
              )}

              <Group justify="space-between" align="flex-end" mt="sm">
                <Button variant="default" size="md" onClick={() => setStep('search')}>
                  {t('common.back')}
                </Button>
                <Stack gap={4} align="flex-end">
                  {breakdown.serviceFeeAmount > 0 && (
                    <Text size="sm">
                      {t('widgets.booking.payNowLabel')}:{' '}
                      <Text component="span" fw={700} c="green.7">
                        {formatMoney(breakdown.serviceFeeAmount, selectedUnit.currency)}
                      </Text>
                    </Text>
                  )}
                  <Button size="md" onClick={handleSubmitDetails} loading={createMutation.isPending} disabled={!canSubmitDetails}>
                    {t('widgets.booking.bookButton')}
                  </Button>
                </Stack>
              </Group>
            </Stack>
          )}

          {step === 'awaitingPayment' && booking && (
            <Stack gap="md" align="center" ta="center" py="md">
              <Text size="md">{t('widgets.booking.awaitingPaymentMessage')}</Text>

              {payError && (
                <Alert color="red" icon={<IconAlertCircle size={16} />} w="100%">
                  {payError}
                </Alert>
              )}

              <Group>
                {payError && (
                  <Button variant="default" size="md" onClick={() => requestPayment(booking)} loading={payMutation.isPending}>
                    {t('widgets.booking.retryPaymentButton')}
                  </Button>
                )}
                <Button size="md" onClick={() => setStep('created')}>
                  {t('widgets.booking.awaitingPaymentDoneButton')}
                </Button>
              </Group>
            </Stack>
          )}

          {step === 'created' && booking && breakdown && (
            <Stack gap="md" align="center" ta="center" py="sm">
              <IconCircleCheck size={52} color="var(--mantine-color-green-6)" />
              <Text fw={700} size="xl">
                {t('widgets.booking.createdMessage')}
              </Text>
              <Text size="sm" c="dimmed">
                {t('widgets.booking.bookingNumberLabel')}: {booking.booking_number}
              </Text>

              <Card withBorder radius="md" padding="md" w="100%">
                <MoneyText size="xl">
                  {formatMoney(breakdown.total, booking.currency)}
                </MoneyText>
                <PriceBreakdownRows breakdown={breakdown} currency={booking.currency} />
              </Card>

              {breakdown.depositAmount > 0 && (
                <Alert color="blue" icon={<IconAlertCircle size={16} />} w="100%">
                  <Text size="sm">
                    {t('widgets.booking.depositNotice', { amount: formatMoney(breakdown.depositAmount, booking.currency) })}
                  </Text>
                </Alert>
              )}

              <Button variant="default" size="md" onClick={handleClose} mt="sm">
                {t('common.close')}
              </Button>
            </Stack>
          )}
        </>
      )}
    </Modal>
  )
}

function MoneyText({ children, size = 'lg', ...props }: { children: React.ReactNode; size?: string; mt?: number }) {
  return (
    <Text fw={800} size={size} c="green.7" {...props}>
      {children}
    </Text>
  )
}

function PriceBreakdownRows({ breakdown, currency }: { breakdown: PricingBreakdown; currency: string }) {
  const { t } = useTranslation()

  return (
    <Stack gap={4} mt={8}>
      {breakdown.serviceFeeAmount > 0 && (
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('widgets.booking.serviceFeeLabel')}
          </Text>
          <Text size="sm">{formatMoney(breakdown.serviceFeeAmount, currency)}</Text>
        </Group>
      )}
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
  unit: WidgetUnit
  hotel?: WidgetHotel
  checkIn: string
  checkOut: string
  onSelect: () => void
}

function BookingUnitCard({ unit, hotel, checkIn, checkOut, onSelect }: BookingUnitCardProps) {
  const { t } = useTranslation()
  const breakdown = getPricingBreakdown(unit)

  return (
    <Card withBorder radius="md" padding="md">
      <WidgetMediaImage src={unit.main_image} alt={unit.name} height={180} />
      <Text fw={700} size="md" mt="sm">
        {unit.name}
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
      {unit.price_for_period ? (
        <>
          <MoneyText size="lg" mt={6}>
            {t('widgets.booking.fromPrice', { amount: formatMoney(unit.price_for_period, unit.currency) })}
          </MoneyText>
          <Text size="sm" c="dimmed">
            {t('widgets.booking.stayDates', { checkIn: formatDateRu(checkIn), checkOut: formatDateRu(checkOut) })}
          </Text>
          <PriceBreakdownRows breakdown={breakdown} currency={unit.currency} />
        </>
      ) : (
        <Badge color="gray" variant="light" mt={4}>
          {t('widgets.booking.noAvailability')}
        </Badge>
      )}
      <Button size="md" mt="md" fullWidth disabled={!unit.price_for_period} onClick={onSelect}>
        {t('widgets.booking.bookButton')}
      </Button>
    </Card>
  )
}
