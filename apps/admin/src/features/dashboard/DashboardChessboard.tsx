import { ActionIcon, Box, Button, Group, LoadingOverlay, Stack, Text, Title } from '@mantine/core'
import {
  useV1BookingsOccupancyRetrieve,
  useV1BookingsPricingAvailabilityRetrieve,
  useV1HotelsList,
  useV1UnitCategoriesList,
  useV1UnitsList,
  type User,
} from '@innos/api'
import { IconChevronLeft, IconChevronRight, IconPlus } from '@tabler/icons-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BookingBlock } from '../bookings/BookingBlock'
import { BookingFormModal } from '../bookings/BookingFormModal'
import { extractErrorMessage } from '../../shared/api/error'
import { ChessboardGrid, type ChessboardColumn } from '../../shared/ui/ChessboardGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TimezoneSelect } from '../../shared/ui/TimezoneSelect'
import { groupBookingBlocks } from '../../shared/utils/bookingBlocks'
import { buildUnitGroupRows } from '../../shared/utils/unitGroups'
import {
  addMonths,
  formatDayOfMonth,
  formatMonthYear,
  formatWeekdayShort,
  getMonthDays,
  isWeekend,
  toIsoDate,
} from '../../shared/utils/date'

interface DashboardChessboardProps {
  me: User | undefined
  blockedForSuperuser: boolean
}

export function DashboardChessboard({ me, blockedForSuperuser }: DashboardChessboardProps) {
  const { t } = useTranslation()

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

  const [selectedTimezone, setSelectedTimezone] = useState<string | undefined>(undefined)
  const timeZone = selectedTimezone ?? me?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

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

  const { data: pricingAvailability } = useV1BookingsPricingAvailabilityRetrieve(
    { start_date: startDate, end_date: endDate },
    { query: { enabled: !blockedForSuperuser } },
  )

  const handleGoPrevMonth = () => setCursor((c) => addMonths(c.year, c.month, -1))
  const handleGoNextMonth = () => setCursor((c) => addMonths(c.year, c.month, 1))

  const [bookingModalOpened, setBookingModalOpened] = useState(false)

  return (
    <Stack gap="md">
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
          <TimezoneSelect
            value={timeZone}
            onChange={setSelectedTimezone}
            profileTimezone={me?.timezone}
            hotels={hotelsData?.results ?? []}
            units={allUnits}
          />
        </Group>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setBookingModalOpened(true)}>
          {t('bookings.addBookingButton')}
        </Button>
      </Group>

      <Group gap={6}>
        <Box style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: 'var(--mantine-color-red-1)' }} />
        <Text size="xs" c="dimmed">
          {t('dashboard.chessboard.unsellableLegend')}
        </Text>
      </Group>

      <Box pos="relative">
        <LoadingOverlay visible={isOccupancyFetching} zIndex={100} overlayProps={{ blur: 1 }} />
        {isOccupancyError ? (
          <QueryErrorState message={extractErrorMessage(occupancyError)} onRetry={() => refetchOccupancy()} />
        ) : (
          <ChessboardGrid
            columns={columns}
            rows={rows}
            timeZone={timeZone}
            renderCell={(rowKey, columnKey) => {
              // Occupied dates are covered by the booking-block overlay
              // rendered on top (renderRowOverlay below), so this tint only
              // ever shows through on genuinely free-but-unsellable cells.
              const isUnsellable = pricingAvailability?.[rowKey]?.[columnKey] === false
              return (
                <Box
                  title={isUnsellable ? t('dashboard.chessboard.unsellableTooltip') : undefined}
                  style={{
                    height: '100%',
                    minHeight: 40,
                    backgroundColor: isUnsellable ? 'var(--mantine-color-red-1)' : undefined,
                  }}
                />
              )
            }}
            renderRowOverlay={(rowKey, cellWidth) => {
              const blocks = groupBookingBlocks(occupancy?.[rowKey] ?? {}, dayKeys)
              return (
                <>
                  {blocks.map((block, index) => (
                    <BookingBlock
                      key={`${block.bookingId}-${block.startIndex}`}
                      block={block}
                      cellWidth={cellWidth}
                      neighborBefore={blocks[index - 1]}
                      neighborAfter={blocks[index + 1]}
                    />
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
