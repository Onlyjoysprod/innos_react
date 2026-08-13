import { Alert, Badge, Card, Group, List, LoadingOverlay, RingProgress, SegmentedControl, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { MonthPickerInput } from '@mantine/dates'
import { useV1DashboardStatsRetrieve, useV1DashboardUpcomingRetrieve, type Booking, type BookingCounts } from '@innos/api'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookingDetailsTrigger } from '../bookings/BookingDetailsTrigger'
import { extractErrorMessage } from '../../shared/api/error'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { formatDateRu, formatMonthYear, toIsoDate } from '../../shared/utils/date'
import { formatMoney } from '../../shared/utils/currency'
import { getBookingStatusColorName } from '../../shared/utils/bookingStatus'

function upcomingGuestName(booking: Booking): string {
  return booking.main_guest?.full_name ?? '—'
}

interface UpcomingBookingRowProps {
  booking: Booking
  date: string
}

function UpcomingBookingRow({ booking, date }: UpcomingBookingRowProps) {
  const { t } = useTranslation()
  return (
    <BookingDetailsTrigger bookingId={booking.id}>
      <Group
        justify="space-between"
        wrap="nowrap"
        py={8}
        px={6}
        className="list-grid-row"
        style={{
          borderRadius: 'var(--mantine-radius-sm)',
          borderBottom: '1px solid var(--mantine-color-default-border)',
        }}
      >
        <div>
          <Text size="sm">{upcomingGuestName(booking)}</Text>
          <Group gap={6} wrap="nowrap">
            <Text size="xs" c="blue">
              {booking.unit_data?.name ?? '—'}
            </Text>
            <Text size="sm" c="dimmed">
              {formatDateRu(date)}
            </Text>
          </Group>
        </div>
        <Badge color={getBookingStatusColorName(booking.status, booking.amount_due)} variant="light">
          {t(`bookings.status.${booking.status}`)}
        </Badge>
      </Group>
    </BookingDetailsTrigger>
  )
}

interface DashboardSummaryProps {
  blockedForSuperuser: boolean
}

interface StatTileProps {
  label: string
  value: string
  color?: string
  subtitle?: string
}

function StatTile({ label, value, color, subtitle }: StatTileProps) {
  return (
    <Card withBorder padding="sm">
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="xl" fw={700} c={color}>
        {value}
      </Text>
      {subtitle && (
        <Text size="xs" c="dimmed">
          {subtitle}
        </Text>
      )}
    </Card>
  )
}

function toYearMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

type Period = 'all' | 'month'

export function DashboardSummary({ blockedForSuperuser }: DashboardSummaryProps) {
  const { t } = useTranslation()

  const [period, setPeriod] = useState<Period>('all')
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date())

  const {
    data: stats,
    isFetching,
    isError,
    error,
    refetch,
  } = useV1DashboardStatsRetrieve(
    period === 'month' ? { month: toYearMonth(selectedMonth) } : undefined,
    { query: { enabled: !blockedForSuperuser } },
  )

  const { data: upcoming } = useV1DashboardUpcomingRetrieve({ query: { enabled: !blockedForSuperuser } })

  if (isError) {
    return <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />
  }

  const bookingCounts: BookingCounts | undefined =
    period === 'all' ? stats?.bookings : stats?.bookings_this_month
  const manualBookingsRevenue =
    period === 'all' ? stats?.revenue.manual_bookings_total : stats?.revenue.manual_bookings_this_month
  const manualBookingsGross =
    period === 'all' ? stats?.revenue.manual_bookings_gross_total : stats?.revenue.manual_bookings_gross_this_month
  const manualBookingsRefunded =
    period === 'all' ? stats?.revenue.manual_bookings_refunded_total : stats?.revenue.manual_bookings_refunded_this_month
  const serviceFeeCollected =
    period === 'all' ? stats?.revenue.service_fee_collected : stats?.revenue.service_fee_collected_this_month
  const serviceFeeGross =
    period === 'all' ? stats?.revenue.service_fee_gross_total : stats?.revenue.service_fee_gross_this_month
  const serviceFeeRefunded =
    period === 'all' ? stats?.revenue.service_fee_refunded_total : stats?.revenue.service_fee_refunded_this_month

  return (
    <Stack gap="md" pos="relative">
      <LoadingOverlay visible={isFetching && !stats} zIndex={100} overlayProps={{ blur: 1 }} />

      {stats && (
        <Card withBorder padding="md">
          <Group justify="space-between" align="flex-start" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">
                {t('dashboard.summary.subscriptionTitle')}
              </Text>
              <Group gap="xs" mt={4}>
                <Text fw={600}>{stats.subscription.tariff ?? t('dashboard.summary.noTariff')}</Text>
                <Badge color={stats.subscription.is_active ? 'green' : 'red'} variant="light">
                  {stats.subscription.is_active
                    ? t('dashboard.summary.subscriptionActive')
                    : t('dashboard.summary.subscriptionInactive')}
                </Badge>
                <Badge color={stats.subscription.auto_renew ? 'blue' : 'gray'} variant="light">
                  {stats.subscription.auto_renew
                    ? t('dashboard.summary.autoRenewOn')
                    : t('dashboard.summary.autoRenewOff')}
                </Badge>
              </Group>
              {stats.subscription.expires_at && (
                <Text size="sm" c="dimmed" mt={4}>
                  {t('dashboard.summary.expiresAt', {
                    date: formatDateRu(toIsoDate(new Date(stats.subscription.expires_at))),
                  })}
                  {stats.subscription.days_remaining != null &&
                    ` · ${t('dashboard.summary.daysRemaining', { count: stats.subscription.days_remaining })}`}
                </Text>
              )}
            </div>
            <div>
              <Text size="xs" c="dimmed" ta="right">
                {t('dashboard.summary.balanceLabel')}
              </Text>
              <Text size="xl" fw={700} ta="right">
                {formatMoney(stats.balance, 'RUB')}
              </Text>
            </div>
          </Group>
        </Card>
      )}

      {upcoming && (upcoming.check_ins.length > 0 || upcoming.check_outs.length > 0) && (
        <div>
          <Title order={5} mb="xs">
            {t('dashboard.summary.upcomingTitle')}
          </Title>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Card withBorder padding="sm">
              <Text size="xs" c="dimmed" mb={4}>
                {t('dashboard.summary.upcomingCheckInsLabel')}
              </Text>
              {upcoming.check_ins.length === 0 ? (
                <Text size="xs" c="dimmed">
                  {t('dashboard.summary.upcomingEmpty')}
                </Text>
              ) : (
                <Stack gap={0}>
                  {upcoming.check_ins.map((booking) => (
                    <UpcomingBookingRow key={booking.id} booking={booking} date={booking.check_in} />
                  ))}
                </Stack>
              )}
            </Card>
            <Card withBorder padding="sm">
              <Text size="xs" c="dimmed" mb={4}>
                {t('dashboard.summary.upcomingCheckOutsLabel')}
              </Text>
              {upcoming.check_outs.length === 0 ? (
                <Text size="xs" c="dimmed">
                  {t('dashboard.summary.upcomingEmpty')}
                </Text>
              ) : (
                <Stack gap={0}>
                  {upcoming.check_outs.map((booking) => (
                    <UpcomingBookingRow key={booking.id} booking={booking} date={booking.check_out} />
                  ))}
                </Stack>
              )}
            </Card>
          </SimpleGrid>
        </div>
      )}

      <Group gap="sm">
        <SegmentedControl
          value={period}
          onChange={(value) => setPeriod(value as Period)}
          data={[
            { value: 'all', label: t('dashboard.summary.periodAllTime') },
            { value: 'month', label: t('dashboard.summary.periodMonth') },
          ]}
        />
        {period === 'month' && (
          <MonthPickerInput
            value={selectedMonth}
            onChange={(value) => value && setSelectedMonth(new Date(value))}
            valueFormat="MMMM YYYY"
            maw={200}
          />
        )}
      </Group>

      {stats && (
        <>
          <div>
            <Title order={5} mb="xs">
              {t('dashboard.summary.resourcesTitle')}
            </Title>
            <SimpleGrid cols={{ base: 2, sm: 3 }}>
              <StatTile label={t('dashboard.summary.hotelsLabel')} value={String(stats.counts.hotels)} />
              <StatTile label={t('dashboard.summary.unitsLabel')} value={String(stats.counts.units)} />
              <StatTile label={t('dashboard.summary.servicesLabel')} value={String(stats.counts.services)} />
            </SimpleGrid>
          </div>

          {bookingCounts && (
            <div>
              <Title order={5} mb="xs">
                {t('dashboard.summary.bookingsTitle')}
              </Title>
              <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }}>
                <StatTile label={t('dashboard.summary.bookingsTotalLabel')} value={String(bookingCounts.total)} />
                <StatTile
                  label={t('bookings.status.awaiting_payment')}
                  value={String(bookingCounts.awaiting_payment)}
                  color={getBookingStatusColorName('awaiting_payment', undefined)}
                />
                <StatTile
                  label={t('bookings.status.pending')}
                  value={String(bookingCounts.pending)}
                  color={getBookingStatusColorName('pending', undefined)}
                />
                <StatTile
                  label={t('bookings.status.confirmed')}
                  value={String(bookingCounts.confirmed)}
                  color={getBookingStatusColorName('confirmed', undefined)}
                />
                <StatTile
                  label={t('bookings.status.completed')}
                  value={String(bookingCounts.completed)}
                  color={getBookingStatusColorName('completed', undefined)}
                />
                <StatTile
                  label={t('bookings.status.canceled')}
                  value={String(bookingCounts.canceled)}
                  color={getBookingStatusColorName('canceled', undefined)}
                />
              </SimpleGrid>
            </div>
          )}

          <div>
            <Title order={5} mb="xs">
              {t('dashboard.summary.revenueTitle')}
            </Title>
            <SimpleGrid cols={{ base: 2, sm: 3 }}>
              <StatTile
                label={t('dashboard.summary.amountDueTotalLabel')}
                value={formatMoney(stats.revenue.amount_due_total, stats.revenue.currency)}
              />
              <StatTile
                label={t('dashboard.summary.manualBookingsTotalLabel')}
                value={formatMoney(manualBookingsRevenue, stats.revenue.currency)}
                subtitle={t('dashboard.summary.revenueBreakdown', {
                  gross: formatMoney(manualBookingsGross, stats.revenue.currency),
                  refunded: formatMoney(manualBookingsRefunded, stats.revenue.currency),
                })}
              />
              <StatTile
                label={t('dashboard.summary.serviceFeeCollectedLabel')}
                value={formatMoney(serviceFeeCollected, stats.revenue.currency)}
                subtitle={t('dashboard.summary.revenueBreakdown', {
                  gross: formatMoney(serviceFeeGross, stats.revenue.currency),
                  refunded: formatMoney(serviceFeeRefunded, stats.revenue.currency),
                })}
              />
              <StatTile
                label={t('dashboard.summary.serviceFeePendingLabel')}
                value={formatMoney(stats.revenue.service_fee_pending, stats.revenue.currency)}
              />
            </SimpleGrid>
          </div>

          <Card withBorder padding="md">
            <Group gap="xl" align="center" wrap="wrap">
              <RingProgress
                size={100}
                thickness={10}
                roundCaps
                sections={[{ value: stats.occupancy.percent, color: 'blue' }]}
                label={
                  <Text ta="center" fw={700} size="sm">
                    {Math.round(stats.occupancy.percent)}%
                  </Text>
                }
              />
              <div>
                <Text size="xs" c="dimmed">
                  {t('dashboard.summary.occupancyTitle')}
                </Text>
                <Text size="sm">
                  {t(
                    period === 'month'
                      ? 'dashboard.summary.occupancyDescriptionMonth'
                      : 'dashboard.summary.occupancyDescriptionUpcoming',
                    {
                      occupied: stats.occupancy.occupied_unit_nights,
                      total: stats.occupancy.total_unit_nights,
                      days: stats.occupancy.horizon_days,
                    },
                  )}
                  {period === 'month' &&
                    ` (${formatMonthYear(selectedMonth.getFullYear(), selectedMonth.getMonth())})`}
                </Text>
              </div>
            </Group>
          </Card>

          {stats.warnings.unpriced_units.length > 0 && (
            <Alert color="yellow" icon={<IconAlertTriangle size={18} />} title={t('dashboard.summary.warningsTitle')}>
              <Text size="sm" mb={4}>
                {t('dashboard.summary.unpricedUnitsMessage', { days: stats.warnings.horizon_days })}
              </Text>
              <List size="sm">
                {stats.warnings.unpriced_units.map((unit) => (
                  <List.Item key={unit.id}>{unit.name}</List.Item>
                ))}
              </List>
            </Alert>
          )}
        </>
      )}
    </Stack>
  )
}
