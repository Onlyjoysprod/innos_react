import { ActionIcon, Box, Button, Group, LoadingOverlay, Stack, Title } from '@mantine/core'
import {
  useV1BookingsOccupancyRetrieve,
  useV1BookingsPricingAvailabilityRetrieve,
  useV1HotelsList,
  useV1UnitCategoriesList,
  useV1UnitsList,
  useV1UsersMeRetrieve,
} from '@innos/api'
import { IconChevronLeft, IconChevronRight, IconPlus } from '@tabler/icons-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookingBlock } from '../features/bookings/BookingBlock'
import { BookingFormModal } from '../features/bookings/BookingFormModal'
import { NoOwnerSelectedNotice } from '../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../features/superuser/store'
import { extractErrorMessage } from '../shared/api/error'
import { ChessboardGrid, type ChessboardColumn } from '../shared/ui/ChessboardGrid'
import { QueryErrorState } from '../shared/ui/QueryErrorState'
import { groupBookingBlocks } from '../shared/utils/bookingBlocks'
import { buildUnitGroupRows } from '../shared/utils/unitGroups'
import {
  addMonths,
  formatDayOfMonth,
  formatMonthYear,
  formatWeekdayShort,
  getMonthDays,
  isWeekend,
  toIsoDate,
} from '../shared/utils/date'

export function DashboardPage() {
  const { t } = useTranslation()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId

  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const monthDays = useMemo(() => getMonthDays(cursor.year, cursor.month), [cursor])
  const dayKeys = useMemo(() => monthDays.map((d) => toIsoDate(d)), [monthDays])
  const startDate = dayKeys[0]
  const endDate = dayKeys[dayKeys.length - 1]

  const { data: unitsData } = useV1UnitsList(
    { page: 1, page_size: 200 },
    { query: { enabled: !blockedForSuperuser } },
  )
  const { data: categoriesData } = useV1UnitCategoriesList(
    { page: 1, page_size: 200 },
    { query: { enabled: !blockedForSuperuser } },
  )
  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: !blockedForSuperuser } })

  const allUnits = unitsData?.results ?? []
  const rows = buildUnitGroupRows(allUnits, categoriesData?.results ?? [], hotelsData?.results ?? [], {
    standalone: t('ratePlans.calendar.standaloneGroupLabel'),
    noCategory: t('ratePlans.calendar.noCategoryGroupLabel'),
  })

  const columns: ChessboardColumn[] = monthDays.map((d) => ({
    key: toIsoDate(d),
    label: (
      <Stack gap={0} align="center">
        <span style={{ fontSize: 10, color: isWeekend(d) ? 'var(--mantine-color-red-6)' : undefined }}>
          {formatWeekdayShort(d)}
        </span>
        <span>{formatDayOfMonth(d)}</span>
      </Stack>
    ),
  }))

  const {
    data: occupancy,
    isFetching: isOccupancyFetching,
    isError: isOccupancyError,
    error: occupancyError,
    refetch: refetchOccupancy,
  } = useV1BookingsOccupancyRetrieve(
    { start_date: startDate, end_date: endDate },
    { query: { enabled: !blockedForSuperuser } },
  )

  const { data: pricingAvailability, isFetching: isPricingFetching } = useV1BookingsPricingAvailabilityRetrieve(
    { start_date: startDate, end_date: endDate },
    { query: { enabled: !blockedForSuperuser } },
  )

  const handleGoPrevMonth = () => setCursor((c) => addMonths(c.year, c.month, -1))
  const handleGoNextMonth = () => setCursor((c) => addMonths(c.year, c.month, 1))

  const [bookingModalOpened, setBookingModalOpened] = useState(false)

  if (blockedForSuperuser) {
    return <NoOwnerSelectedNotice />
  }

  return (
    <Stack gap="md">
      <Title order={2}>{t('dashboard.title')}</Title>

      <Group justify="space-between" wrap="wrap">
        <Group gap="xs">
          <ActionIcon variant="default" onClick={handleGoPrevMonth} aria-label={t('ratePlans.calendar.prevMonth')}>
            <IconChevronLeft size={16} />
          </ActionIcon>
          <Title order={4} tt="capitalize" miw={160} ta="center">
            {formatMonthYear(cursor.year, cursor.month)}
          </Title>
          <ActionIcon variant="default" onClick={handleGoNextMonth} aria-label={t('ratePlans.calendar.nextMonth')}>
            <IconChevronRight size={16} />
          </ActionIcon>
        </Group>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setBookingModalOpened(true)}>
          {t('bookings.addBookingButton')}
        </Button>
      </Group>

      <Box pos="relative">
        <LoadingOverlay visible={isOccupancyFetching || isPricingFetching} zIndex={100} overlayProps={{ blur: 1 }} />
        {isOccupancyError ? (
          <QueryErrorState message={extractErrorMessage(occupancyError)} onRetry={() => refetchOccupancy()} />
        ) : (
          <ChessboardGrid
            columns={columns}
            rows={rows}
            renderCell={(rowKey, columnKey) => {
              const available = pricingAvailability?.[rowKey]?.[columnKey]
              const backgroundColor =
                available == null
                  ? undefined
                  : available
                    ? 'var(--mantine-color-green-1)'
                    : 'var(--mantine-color-red-1)'
              return <Box style={{ height: '100%', minHeight: 40, backgroundColor }} />
            }}
            renderRowOverlay={(rowKey, cellWidth) => {
              const blocks = groupBookingBlocks(occupancy?.[rowKey] ?? {}, dayKeys)
              return (
                <>
                  {blocks.map((block) => (
                    <BookingBlock key={`${block.bookingId}-${block.startIndex}`} block={block} cellWidth={cellWidth} />
                  ))}
                </>
              )
            }}
          />
        )}
      </Box>

      <BookingFormModal opened={bookingModalOpened} onClose={() => setBookingModalOpened(false)} />
    </Stack>
  )
}
