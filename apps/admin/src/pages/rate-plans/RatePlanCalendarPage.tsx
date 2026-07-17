import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Loader,
  LoadingOverlay,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Switch,
  Text,
  Title,
} from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '@mantine/notifications'
import { useV1RatePlansRetrieve, useV1UnitsList, useV1UsersMeRetrieve, type Unit } from '@innos/api'
import { IconArrowLeft } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { toIsoDate, useRatePlanCalendar, useSetPrices, useSetRestrictions } from '../../features/rate-plans/api'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, listGridRowStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'

const MAX_VIEW_RANGE_DAYS = 92
const gridColumns = '1fr 1fr 0.8fr 1fr 1fr 1fr 1fr'

function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

function daysBetween(startIso: string, endIso: string): number {
  const start = new Date(startIso)
  const end = new Date(endIso)
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
}

function formatDateRu(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}.${month}.${year}`
}

export function RatePlanCalendarPage() {
  const { t } = useTranslation()
  const { ratePlanId } = useParams()
  const id = Number(ratePlanId)

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId

  const { data: ratePlan, isLoading: isRatePlanLoading } = useV1RatePlansRetrieve(id, {
    query: { enabled: !blockedForSuperuser },
  })

  const attachedUnitIds = (ratePlan?.unit_ids as number[] | undefined) ?? []
  const { data: attachedUnitsData } = useV1UnitsList(
    { id__in: attachedUnitIds, page: 1 },
    { query: { enabled: attachedUnitIds.length > 0 } },
  )
  const unitOptions = (attachedUnitsData?.results ?? []).map((u: Unit) => ({
    value: String(u.id),
    label: u.name,
  }))

  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null)

  const today = new Date()
  const [viewRange, setViewRange] = useState<[string | null, string | null]>([
    toIsoDate(today),
    toIsoDate(addDays(today, 13)),
  ])
  const [viewStart, viewEnd] = viewRange
  const viewRangeTooLong =
    Boolean(viewStart) && Boolean(viewEnd) && daysBetween(viewStart!, viewEnd!) > MAX_VIEW_RANGE_DAYS

  const {
    data: calendar,
    isFetching: isCalendarFetching,
    isError: isCalendarError,
    error: calendarError,
    refetch: refetchCalendar,
  } = useRatePlanCalendar(
    id,
    { unit_id: Number(selectedUnitId), start_date: viewStart ?? '', end_date: viewEnd ?? '' },
    { query: { enabled: Boolean(selectedUnitId) && Boolean(viewStart) && Boolean(viewEnd) && !viewRangeTooLong } },
  )

  const calendarDates: string[] = []
  if (viewStart && viewEnd && !viewRangeTooLong) {
    const count = daysBetween(viewStart, viewEnd) + 1
    for (let i = 0; i < count; i += 1) {
      calendarDates.push(toIsoDate(addDays(new Date(viewStart), i)))
    }
  }

  // --- Set prices panel ---
  const [priceRange, setPriceRange] = useState<[string | null, string | null]>([null, null])
  const [price, setPrice] = useState<number | ''>('')
  const [childPrice, setChildPrice] = useState<number | ''>('')
  const [priceUnitIds, setPriceUnitIds] = useState<string[]>([])
  const setPricesMutation = useSetPrices(id)

  const handleSetPrices = async () => {
    if (!priceRange[0] || !priceRange[1] || price === '') return
    try {
      await setPricesMutation.mutateAsync({
        start_date: priceRange[0],
        end_date: priceRange[1],
        price: String(price),
        child_price: childPrice !== '' ? String(childPrice) : undefined,
        unit_ids: priceUnitIds.length > 0 ? priceUnitIds.map(Number) : undefined,
      })
      notifications.show({ color: 'green', message: t('ratePlans.calendar.pricesUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  // --- Set restrictions panel ---
  const [restrictionRange, setRestrictionRange] = useState<[string | null, string | null]>([null, null])
  const [salesClosed, setSalesClosed] = useState(false)
  const [checkinClosed, setCheckinClosed] = useState(false)
  const [earlyCheckinAllowed, setEarlyCheckinAllowed] = useState(false)
  const [lateCheckoutAllowed, setLateCheckoutAllowed] = useState(false)
  const [restrictionUnitIds, setRestrictionUnitIds] = useState<string[]>([])
  const setRestrictionsMutation = useSetRestrictions(id)

  const handleSetRestrictions = async () => {
    if (!restrictionRange[0] || !restrictionRange[1]) return
    try {
      await setRestrictionsMutation.mutateAsync({
        start_date: restrictionRange[0],
        end_date: restrictionRange[1],
        sales_closed: salesClosed,
        checkin_closed: checkinClosed,
        early_checkin_allowed: earlyCheckinAllowed,
        late_checkout_allowed: lateCheckoutAllowed,
        unit_ids: restrictionUnitIds.length > 0 ? restrictionUnitIds.map(Number) : undefined,
      })
      notifications.show({ color: 'green', message: t('ratePlans.calendar.restrictionsUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  if (blockedForSuperuser) {
    return <NoOwnerSelectedNotice />
  }

  if (isRatePlanLoading || !ratePlan) {
    return <Loader />
  }

  return (
    <Stack gap="md">
      <Group gap="xs">
        <ActionIcon component={Link} to="/rate-plans" variant="subtle">
          <IconArrowLeft size={18} />
        </ActionIcon>
        <Title order={2}>
          {t('ratePlans.calendar.title')} — {ratePlan.name}
        </Title>
      </Group>

      <Card withBorder padding="md">
        <Group align="flex-end" gap="md" wrap="wrap">
          <Select
            label={t('ratePlans.calendar.unitLabel')}
            placeholder={t('ratePlans.calendar.unitPlaceholder')}
            data={unitOptions}
            value={selectedUnitId}
            onChange={setSelectedUnitId}
            w={260}
          />
          <DatePickerInput
            type="range"
            valueFormat="DD.MM.YYYY"
            label={t('ratePlans.calendar.rangeLabel')}
            value={viewRange}
            onChange={setViewRange}
            w={260}
          />
        </Group>
        {viewRangeTooLong && (
          <Text size="sm" c="red" mt="xs">
            {t('ratePlans.calendar.rangeTooLong', { max: MAX_VIEW_RANGE_DAYS })}
          </Text>
        )}
      </Card>

      {!selectedUnitId && (
        <Text c="dimmed" ta="center" mt="md">
          {t('ratePlans.calendar.selectUnitHint')}
        </Text>
      )}

      {selectedUnitId && !viewRangeTooLong && (
        <Box pos="relative">
          <LoadingOverlay visible={isCalendarFetching} zIndex={100} overlayProps={{ blur: 1 }} />

          <Box style={{ ...listGridRowStyle, gridTemplateColumns: gridColumns, fontWeight: 600, fontSize: 'var(--mantine-font-size-sm)' }}>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnDate')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnPrice')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnOccupied')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnSalesClosed')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnCheckinClosed')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnEarlyCheckin')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.calendar.columnLateCheckout')}</Text>
          </Box>
          {calendarDates.map((dateIso) => {
            const day = calendar?.[dateIso]
            return (
              <Box
                key={dateIso}
                className="list-grid-row"
                style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
              >
                <Text size="sm">{formatDateRu(dateIso)}</Text>
                <Text size="sm">{day?.price ?? '—'}</Text>
                <Badge color={day?.occupied ? 'orange' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                  {day?.occupied ? t('common.yes') : t('common.no')}
                </Badge>
                <Badge color={day?.sales_closed ? 'red' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                  {day?.sales_closed ? t('common.yes') : t('common.no')}
                </Badge>
                <Badge color={day?.checkin_closed ? 'red' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                  {day?.checkin_closed ? t('common.yes') : t('common.no')}
                </Badge>
                <Badge color={day?.early_checkin_allowed ? 'green' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                  {day?.early_checkin_allowed ? t('common.yes') : t('common.no')}
                </Badge>
                <Badge color={day?.late_checkout_allowed ? 'green' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                  {day?.late_checkout_allowed ? t('common.yes') : t('common.no')}
                </Badge>
              </Box>
            )
          })}

          {isCalendarError && (
            <QueryErrorState message={extractErrorMessage(calendarError)} onRetry={() => refetchCalendar()} />
          )}
        </Box>
      )}

      <Group align="flex-start" gap="md" grow>
        <Card withBorder padding="md">
          <Title order={5} mb="sm">{t('ratePlans.calendar.setPricesTitle')}</Title>
          <Stack gap="sm">
            <DatePickerInput
              type="range"
              valueFormat="DD.MM.YYYY"
              label={t('ratePlans.calendar.rangeLabel')}
              value={priceRange}
              onChange={setPriceRange}
            />
            <NumberInput
              label={t('ratePlans.calendar.priceLabel')}
              value={price}
              onChange={(value) => setPrice(value === '' ? '' : Number(value))}
              min={0}
              decimalScale={2}
              required
            />
            {ratePlan.use_child_pricing && (
              <NumberInput
                label={t('ratePlans.calendar.childPriceLabel')}
                value={childPrice}
                onChange={(value) => setChildPrice(value === '' ? '' : Number(value))}
                min={0}
                decimalScale={2}
              />
            )}
            <MultiSelect
              label={t('ratePlans.calendar.unitsLabel')}
              description={t('ratePlans.calendar.unitsAllHint')}
              data={unitOptions}
              value={priceUnitIds}
              onChange={setPriceUnitIds}
              clearable
            />
            <Button
              onClick={handleSetPrices}
              disabled={!priceRange[0] || !priceRange[1] || price === ''}
              loading={setPricesMutation.isPending}
            >
              {t('ratePlans.calendar.applyButton')}
            </Button>
          </Stack>
        </Card>

        <Card withBorder padding="md">
          <Title order={5} mb="sm">{t('ratePlans.calendar.setRestrictionsTitle')}</Title>
          <Stack gap="sm">
            <DatePickerInput
              type="range"
              valueFormat="DD.MM.YYYY"
              label={t('ratePlans.calendar.rangeLabel')}
              value={restrictionRange}
              onChange={setRestrictionRange}
            />
            <Switch
              label={t('ratePlans.calendar.columnSalesClosed')}
              checked={salesClosed}
              onChange={(event) => setSalesClosed(event.currentTarget.checked)}
            />
            <Switch
              label={t('ratePlans.calendar.columnCheckinClosed')}
              checked={checkinClosed}
              onChange={(event) => setCheckinClosed(event.currentTarget.checked)}
            />
            <Switch
              label={t('ratePlans.calendar.columnEarlyCheckin')}
              checked={earlyCheckinAllowed}
              onChange={(event) => setEarlyCheckinAllowed(event.currentTarget.checked)}
              disabled={!ratePlan.early_checkin_enabled}
            />
            <Switch
              label={t('ratePlans.calendar.columnLateCheckout')}
              checked={lateCheckoutAllowed}
              onChange={(event) => setLateCheckoutAllowed(event.currentTarget.checked)}
              disabled={!ratePlan.late_checkout_enabled}
            />
            <MultiSelect
              label={t('ratePlans.calendar.unitsLabel')}
              description={t('ratePlans.calendar.unitsAllHint')}
              data={unitOptions}
              value={restrictionUnitIds}
              onChange={setRestrictionUnitIds}
              clearable
            />
            <Button
              onClick={handleSetRestrictions}
              disabled={!restrictionRange[0] || !restrictionRange[1]}
              loading={setRestrictionsMutation.isPending}
            >
              {t('ratePlans.calendar.applyButton')}
            </Button>
          </Stack>
        </Card>
      </Group>
    </Stack>
  )
}
