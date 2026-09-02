import { ActionIcon, Box, Button, Checkbox, Divider, Group, LoadingOverlay, Popover, Select, Stack } from '@mantine/core'
import { useMediaQuery, useViewportSize } from '@mantine/hooks'
import {
  useV1BookingsOccupancyRetrieve,
  useV1BookingsPricingAvailabilityRetrieve,
  useV1HotelsList,
  useV1UnitCategoriesList,
  useV1UnitsList,
  type UnitCategory,
  type User,
} from '@innos/api'
import { IconChevronLeft, IconChevronRight, IconFilter, IconPlus } from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { BookingBlock } from '../bookings/BookingBlock'
import { BookingFormModal } from '../bookings/BookingFormModal'
import { ChessboardDragPreview } from '../bookings/ChessboardDragPreview'
import { ChessboardMoveConfirmModal } from '../bookings/ChessboardMoveConfirmModal'
import { MonthNavHoldRing } from '../bookings/MonthNavHoldRing'
import { useChessboardDrag } from '../bookings/useChessboardDrag'
import { extractErrorMessage } from '../../shared/api/error'
import { ChessboardGrid, type ChessboardColumn, type ChessboardRow } from '../../shared/ui/ChessboardGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TimezoneSelect, useTimezoneOptions } from '../../shared/ui/TimezoneSelect'
import { groupBookingBlocks } from '../../shared/utils/bookingBlocks'
import { buildUnitGroupRows } from '../../shared/utils/unitGroups'
import {
  addDays,
  addMonths,
  formatDayOfMonth,
  formatMonthName,
  formatWeekdayShort,
  getMonthDays,
  isWeekend,
  MONTH_COUNT,
  toIsoDate,
} from '../../shared/utils/date'

interface DashboardChessboardProps {
  me: User | undefined
  queriesEnabled: boolean
  // Owned by DashboardPage (not here) so the mobile "Добавить бронирование"
  // button — moved up next to the page title, see DashboardPage.tsx — can
  // open the same modal as this component's own desktop-only button.
  bookingModalOpened: boolean
  onBookingModalOpenedChange: (opened: boolean) => void
}

export function DashboardChessboard({
  me,
  queriesEnabled,
  bookingModalOpened,
  onBookingModalOpenedChange,
}: DashboardChessboardProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')

  const [searchParams, setSearchParams] = useSearchParams()
  // Persisted as ?month=YYYY-MM (1-indexed, unlike the internal 0-indexed
  // month field below) so a page refresh — or sharing/bookmarking the URL —
  // keeps whichever month was being looked at instead of always snapping
  // back to the current one.
  const [cursor, setCursor] = useState(() => {
    const monthParam = searchParams.get('month')
    const match = monthParam ? /^(\d{4})-(\d{2})$/.exec(monthParam) : null
    if (match) {
      const year = Number(match[1])
      const month = Number(match[2]) - 1
      if (month >= 0 && month <= 11) return { year, month }
    }
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const monthDays = useMemo(() => getMonthDays(cursor.year, cursor.month), [cursor])
  const dayKeys = useMemo(() => monthDays.map((d) => toIsoDate(d)), [monthDays])
  const startDate = dayKeys[0]
  const endDate = dayKeys[dayKeys.length - 1]

  const [showArchived, setShowArchived] = useState(false)

  // Row-visibility filters — purely client-side, over whatever hotels/
  // categories the currently loaded units actually contain ("по найденным
  // результатам"). A hotel toggle hides ALL of that hotel's units regardless
  // of category; a category toggle hides just that category's units within
  // an otherwise-visible hotel.
  const [excludedHotelIds, setExcludedHotelIds] = useState<Set<number>>(new Set())
  const [excludedCategoryIds, setExcludedCategoryIds] = useState<Set<number>>(new Set())
  const [standaloneExcluded, setStandaloneExcluded] = useState(false)
  const toggleExcludedHotel = (hotelId: number) =>
    setExcludedHotelIds((prev) => {
      const next = new Set(prev)
      if (next.has(hotelId)) next.delete(hotelId)
      else next.add(hotelId)
      return next
    })
  const toggleExcludedCategory = (categoryId: number) =>
    setExcludedCategoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      return next
    })
  const resetRowFilters = () => {
    setExcludedHotelIds(new Set())
    setExcludedCategoryIds(new Set())
    setStandaloneExcluded(false)
    setShowArchived(false)
  }
  const activeRowFilterCount =
    excludedHotelIds.size + excludedCategoryIds.size + (standaloneExcluded ? 1 : 0) + (showArchived ? 1 : 0)

  const { data: unitsData } = useV1UnitsList(
    { page: 1, page_size: 200 },
    { query: { enabled: queriesEnabled } },
  )
  // Archived units (is_active=false) are excluded from the default list —
  // only fetched at all once the toggle below is on, and rendered as one
  // flat group at the bottom (see archivedRows) rather than folded into the
  // normal hotel/category grouping, since they're only kept around for old
  // bookings' sake, not as part of the owner's real inventory structure.
  const { data: archivedUnitsData } = useV1UnitsList(
    { page: 1, page_size: 200, is_active: false },
    { query: { enabled: queriesEnabled && showArchived } },
  )
  const { data: categoriesData } = useV1UnitCategoriesList(
    { page: 1, page_size: 200 },
    { query: { enabled: queriesEnabled } },
  )
  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: queriesEnabled } })

  const [selectedTimezone, setSelectedTimezone] = useState<string | undefined>(undefined)
  const timeZone = selectedTimezone ?? me?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  const activeUnits = useMemo(() => unitsData?.results ?? [], [unitsData])
  const archivedUnits = useMemo(
    () => (showArchived ? (archivedUnitsData?.results ?? []) : []),
    [showArchived, archivedUnitsData],
  )
  const allUnits = useMemo(() => [...activeUnits, ...archivedUnits], [activeUnits, archivedUnits])
  const timezoneOptions = useTimezoneOptions(me?.timezone, hotelsData?.results ?? [], allUnits)

  const passesRowFilters = useCallback(
    (unit: (typeof activeUnits)[number]) => {
      if (!unit.hotel) return !standaloneExcluded
      if (excludedHotelIds.has(unit.hotel)) return false
      if (unit.category && excludedCategoryIds.has(unit.category)) return false
      return true
    },
    [excludedHotelIds, excludedCategoryIds, standaloneExcluded],
  )
  const filteredActiveUnits = useMemo(
    () => activeUnits.filter(passesRowFilters),
    [activeUnits, passesRowFilters],
  )
  const filteredArchivedUnits = useMemo(
    () => archivedUnits.filter(passesRowFilters),
    [archivedUnits, passesRowFilters],
  )

  // Filter options are built from the FULL (unfiltered) unit list so a
  // hotel/category toggled off doesn't make its own checkbox disappear.
  const filterableHotels = useMemo(() => {
    const hotelIdsWithUnits = new Set(activeUnits.flatMap((u) => (u.hotel ? [u.hotel] : [])))
    return (hotelsData?.results ?? []).filter((h) => hotelIdsWithUnits.has(h.id))
  }, [activeUnits, hotelsData])
  const filterableCategoriesByHotelId = useMemo(() => {
    const categoryIdsWithUnits = new Set(activeUnits.flatMap((u) => (u.category ? [u.category] : [])))
    const map = new Map<number, UnitCategory[]>()
    for (const category of categoriesData?.results ?? []) {
      if (!categoryIdsWithUnits.has(category.id)) continue
      if (!map.has(category.hotel)) map.set(category.hotel, [])
      map.get(category.hotel)!.push(category)
    }
    return map
  }, [activeUnits, categoriesData])
  const hasStandaloneUnits = useMemo(() => activeUnits.some((u) => !u.hotel), [activeUnits])

  const rows = useMemo(() => {
    const activeRows = buildUnitGroupRows(
      filteredActiveUnits,
      categoriesData?.results ?? [],
      hotelsData?.results ?? [],
      {
        standalone: t('ratePlans.calendar.standaloneGroupLabel'),
        noCategory: t('ratePlans.calendar.noCategoryGroupLabel'),
      },
    )
    if (filteredArchivedUnits.length === 0) return activeRows
    const archivedRows: ChessboardRow[] = [
      { type: 'group', key: 'archived', label: t('dashboard.chessboard.archivedGroupLabel') },
      ...filteredArchivedUnits.map((unit) => ({ type: 'item' as const, key: String(unit.id), label: unit.name })),
    ]
    return [...activeRows, ...archivedRows]
  }, [filteredActiveUnits, filteredArchivedUnits, categoriesData, hotelsData, t])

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
    { start_date: startDate, end_date: endDate, include_archived: showArchived || undefined },
    // keepPreviousData matters here specifically for drag-across-month —
    // without it, the grid would blank out mid-drag every time the auto
    // month-switch refetches, instead of just quietly swapping in place.
    { query: { enabled: queriesEnabled, placeholderData: keepPreviousData } },
  )

  const { data: pricingAvailability } = useV1BookingsPricingAvailabilityRetrieve(
    { start_date: startDate, end_date: endDate, include_archived: showArchived || undefined },
    { query: { enabled: queriesEnabled } },
  )

  // Same [minYear, maxYear] bound the year select below offers as options —
  // computed here first so handleNavigateMonth (chevrons + the drag-hold
  // month flip, which shares it) can clamp against it too. Without this, the
  // chevrons/hold-flip could walk the cursor to a year outside that range
  // entirely (e.g. 2028 with only 2026-2027 selectable) — the grid would
  // keep rendering that month's occupancy just fine, but the year select
  // above it would have nothing to show as selected, silently out of sync
  // with what's actually on screen.
  const currentYear = new Date().getFullYear()
  const accountYear = me?.created_at ? new Date(me.created_at).getFullYear() : currentYear
  const minYear = Math.min(accountYear, currentYear)
  const maxYear = currentYear + 1

  // Functional update — this same closure is captured ONCE by a chessboard
  // drag gesture (useChessboardDrag reads it via onNavigateMonth) and can
  // fire repeatedly from a single gesture (holding on a chevron keeps
  // flipping months without releasing the pointer in between). Reading
  // `cursor` directly here would repeat off the value from whenever the
  // drag started rather than wherever it's actually gotten to since —
  // every repeat would compute the SAME target month instead of advancing
  // further, which is exactly the "stuck after one flip" bug this fixes.
  // minYear/maxYear are safe to close over normally (not via the updater) —
  // unlike `cursor` they aren't expected to change mid-gesture.
  const handleNavigateMonth = useCallback(
    (direction: 1 | -1) => {
      setCursor((c) => {
        const next = addMonths(c.year, c.month, direction)
        if (next.year < minYear || next.year > maxYear) return c
        return next
      })
    },
    [minYear, maxYear],
  )

  // Kept in sync separately (not inside the setCursor updater above) since
  // updater functions run under StrictMode's double-invoke check in dev —
  // calling setSearchParams from inside one would double the URL write.
  useEffect(() => {
    setSearchParams(
      (prev) => {
        prev.set('month', `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`)
        return prev
      },
      { replace: true },
    )
  }, [cursor, setSearchParams])
  const handleGoPrevMonth = () => handleNavigateMonth(-1)
  const handleGoNextMonth = () => handleNavigateMonth(1)

  // A plain jump-to-year dropdown, not another pair of chevrons — options
  // only, from the account's creation year (there's nothing to browse
  // before it) through a year out from now (bookings are routinely made
  // that far ahead). Deliberately outside the chessboard-drag machinery
  // entirely (no data-month-nav-style hook into useChessboardDrag) — unlike
  // the month chevrons, hovering it mid-drag does nothing, by design.
  const yearOptions = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(minYear + i))
  const handleYearChange = (value: string | null) => {
    if (value) setCursor((c) => ({ year: Number(value), month: c.month }))
  }

  // Same idea as the year select — a plain jump list, independent of the
  // chevrons' own hold-to-flip drag behavior (data-month-nav) and not wired
  // into it at all, by design.
  const monthOptions = Array.from({ length: MONTH_COUNT }, (_, month) => ({
    value: String(month),
    label: formatMonthName(month),
  }))
  const handleMonthChange = (value: string | null) => {
    if (value) setCursor((c) => ({ year: c.year, month: Number(value) }))
  }

  // On mobile the grid is capped to whatever vertical space is actually left
  // below it (header/tabs/month-nav/legend), so the PAGE never scrolls —
  // only the grid's own overflow:auto box does, both directions. Measured
  // via the wrapper's own position rather than hand-summed fixed heights,
  // since the content above it (i18n string lengths, timezone select
  // wrapping) isn't a fixed, predictable height.
  const gridWrapperRef = useRef<HTMLDivElement>(null)
  const { height: viewportHeight } = useViewportSize()
  const [mobileGridMaxHeight, setMobileGridMaxHeight] = useState<number>()
  useLayoutEffect(() => {
    if (!isMobile) return
    const el = gridWrapperRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top
    setMobileGridMaxHeight(Math.max(240, viewportHeight - top - 12))
  }, [isMobile, viewportHeight])

  const resolveUnitName = useCallback((unitId: number) => allUnits.find((u) => u.id === unitId)?.name ?? '', [allUnits])
  // Best-effort — only covers the currently-fetched occupancy window (the
  // visible month), so a drop past a month boundary that just auto-switched
  // can't be checked locally and falls through to "available" (the backend
  // still validates for real; this is only meant to catch the common,
  // obviously-doomed same-page case before bothering the user with a modal).
  const isRangeAvailable = useCallback(
    (
      targetUnitId: number,
      checkIn: string,
      checkOut: string,
      excludeBookingId: number,
      requestedEarlyCheckin: boolean,
      requestedLateCheckout: boolean,
    ): boolean => {
      const unitOccupancy = occupancy?.[String(targetUnitId)]
      if (!unitOccupancy) return true
      for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
        const info = unitOccupancy[d]
        if (info != null && info.booking_id !== excludeBookingId) return false
      }
      // Mirrors EditDatesModal's earlyCheckinArrivalDates special case — the
      // occupied grid never marks a checkout day itself (get_occupancy_by_unit
      // adds nothing there for a plain night-based stay), so the loop above
      // alone would miss a checkout landing exactly on a neighbor's own
      // check_in day. Two INDEPENDENT backend rules can reject this same
      // boundary, so either one alone is enough: is_available_for_dates
      // rejects it when the NEIGHBOR has an approved early check-in
      // (unconditional on this booking's own flags) — and
      // is_late_checkout_allowed separately rejects it whenever THIS booking
      // itself has an approved late checkout, regardless of the neighbor's
      // own flags (that validation re-runs on every save, since the
      // serializer carries requested_late_checkout forward from the existing
      // instance even when a plain move/resize never touches that field).
      const checkoutDayInfo = unitOccupancy[checkOut]
      if (
        checkoutDayInfo != null &&
        checkoutDayInfo.booking_id !== excludeBookingId &&
        checkoutDayInfo.check_in === checkOut &&
        (checkoutDayInfo.requested_early_checkin || requestedLateCheckout)
      ) {
        return false
      }
      // Symmetric case on the OTHER boundary: a neighbor's own approved late
      // checkout (get_occupancy_by_unit already extends its occupied days to
      // include its own check_out, so the plain loop above already catches
      // that half — nothing extra needed there) OR this booking's own
      // approved early check-in landing on a neighbor's plain checkout, which
      // the loop can't see at all (that day isn't occupied by anyone in the
      // grid, since a normal checkout doesn't consume a night) but
      // is_early_checkin_allowed rejects unconditionally regardless of the
      // neighbor's own flags. The neighbor's info lives at the day BEFORE
      // this checkIn (their own last occupied night), not at checkIn itself.
      if (requestedEarlyCheckin) {
        const beforeCheckInInfo = unitOccupancy[addDays(checkIn, -1)]
        if (
          beforeCheckInInfo != null &&
          beforeCheckInInfo.booking_id !== excludeBookingId &&
          beforeCheckInInfo.check_out === checkIn
        ) {
          return false
        }
      }
      return true
    },
    [occupancy],
  )
  const { drag, pendingMove, startDrag, closeConfirm, monthNavHold } = useChessboardDrag({
    onNavigateMonth: handleNavigateMonth,
    resolveUnitName,
    isRangeAvailable,
  })

  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="wrap">
        <Group gap="xs" wrap="nowrap" style={isMobile ? { width: '100%' } : undefined}>
          {!isMobile && (
            <Select
              data={yearOptions}
              value={String(cursor.year)}
              onChange={handleYearChange}
              allowDeselect={false}
              w={90}
              aria-label={t('dashboard.chessboard.yearSelectLabel')}
            />
          )}
          <ActionIcon
            data-month-nav="prev"
            variant="default"
            onClick={handleGoPrevMonth}
            disabled={cursor.year === minYear && cursor.month === 0}
            aria-label={t('ratePlans.calendar.prevMonth')}
            // A hint that hovering here does something while a booking is
            // being dragged — only for kind: 'move' though, the chevrons
            // aren't a hold-to-flip target during a resize (see tick()'s own
            // kind === 'move' gate on checkMonthNavHold in useChessboardDrag).
            className={drag?.kind === 'move' ? 'chessboard-month-nav-glow' : undefined}
          >
            <IconChevronLeft size={16} />
          </ActionIcon>
          {/* Mobile only — sits between the prev chevron and the month
              itself rather than leading the whole row (desktop's spot,
              above) so it doesn't fight the chevron for the same edge of a
              narrow screen. Trades away perfectly centering the month text
              (there's a select before it now but nothing after), which is
              fine — legible and reachable matters more here than centered. */}
          {isMobile && (
            <Select
              data={yearOptions}
              value={String(cursor.year)}
              onChange={handleYearChange}
              allowDeselect={false}
              w={90}
              aria-label={t('dashboard.chessboard.yearSelectLabel')}
            />
          )}
          <Select
            data={monthOptions}
            value={String(cursor.month)}
            onChange={handleMonthChange}
            allowDeselect={false}
            variant="unstyled"
            size={isMobile ? 'lg' : 'md'}
            // No chevron — this isn't a real dropdown-affordance concern
            // (the whole row already has two much more obvious ones either
            // side of it), and rightSectionWidth={0} on top of that reclaims
            // the space it would've reserved, which otherwise pushed the
            // centered month text visibly left of true-center on mobile.
            rightSection={null}
            rightSectionWidth={0}
            styles={{ input: { fontWeight: 600, textAlign: 'center', paddingRight: 0 } }}
            style={isMobile ? { flex: 1 } : { minWidth: 160 }}
            comboboxProps={{ width: 160, position: 'bottom' }}
            aria-label={t('dashboard.chessboard.monthSelectLabel')}
          />
          <ActionIcon
            data-month-nav="next"
            variant="default"
            onClick={handleGoNextMonth}
            disabled={cursor.year === maxYear && cursor.month === 11}
            aria-label={t('ratePlans.calendar.nextMonth')}
            className={drag?.kind === 'move' ? 'chessboard-month-nav-glow' : undefined}
          >
            <IconChevronRight size={16} />
          </ActionIcon>
          {!isMobile && (
            <TimezoneSelect
              value={timeZone}
              onChange={setSelectedTimezone}
              profileTimezone={me?.timezone}
              hotels={hotelsData?.results ?? []}
              units={allUnits}
            />
          )}
        </Group>
        {/* Mobile equivalent lives next to the page title — see DashboardPage.tsx */}
        {!isMobile && (
          <Button leftSection={<IconPlus size={16} />} onClick={() => onBookingModalOpenedChange(true)}>
            {t('bookings.addBookingButton')}
          </Button>
        )}
      </Group>
      <Group justify="flex-start" wrap="wrap" gap="xs">
        <Popover position="bottom-start" withArrow shadow="md">
          <Popover.Target>
            <Button variant="default" size="xs" leftSection={<IconFilter size={14} />}>
              {t('dashboard.chessboard.filterButtonLabel')}
              {activeRowFilterCount > 0 ? ` (${activeRowFilterCount})` : ''}
            </Button>
          </Popover.Target>
          <Popover.Dropdown>
            <Stack gap={6} miw={220} style={{ maxHeight: 360, overflowY: 'auto' }}>
              <Checkbox
                label={t('dashboard.chessboard.showArchivedToggle')}
                checked={showArchived}
                onChange={(event) => setShowArchived(event.currentTarget.checked)}
              />
              {(filterableHotels.length > 0 || hasStandaloneUnits) && <Divider />}
              {filterableHotels.map((hotel) => (
                <Stack key={hotel.id} gap={2}>
                  <Checkbox
                    label={hotel.name}
                    checked={!excludedHotelIds.has(hotel.id)}
                    onChange={() => toggleExcludedHotel(hotel.id)}
                  />
                  {(filterableCategoriesByHotelId.get(hotel.id) ?? []).map((category) => (
                    <Checkbox
                      key={category.id}
                      ml="lg"
                      size="xs"
                      label={category.name}
                      disabled={excludedHotelIds.has(hotel.id)}
                      checked={!excludedHotelIds.has(hotel.id) && !excludedCategoryIds.has(category.id)}
                      onChange={() => toggleExcludedCategory(category.id)}
                    />
                  ))}
                </Stack>
              ))}
              {hasStandaloneUnits && (
                <Checkbox
                  label={t('ratePlans.calendar.standaloneGroupLabel')}
                  checked={!standaloneExcluded}
                  onChange={(event) => setStandaloneExcluded(!event.currentTarget.checked)}
                />
              )}
              {activeRowFilterCount > 0 && (
                <Button variant="subtle" size="compact-xs" style={{ alignSelf: 'flex-start' }} onClick={resetRowFilters}>
                  {t('dashboard.chessboard.resetFiltersButton')}
                </Button>
              )}
            </Stack>
          </Popover.Dropdown>
        </Popover>
        {isMobile && timezoneOptions.length > 1 && (
          <TimezoneSelect
            value={timeZone}
            onChange={setSelectedTimezone}
            profileTimezone={me?.timezone}
            hotels={hotelsData?.results ?? []}
            units={allUnits}
          />
        )}
      </Group>

      <Box pos="relative" ref={gridWrapperRef}>
        <LoadingOverlay visible={isOccupancyFetching} zIndex={100} overlayProps={{ blur: 1 }} />
        {isOccupancyError ? (
          <QueryErrorState message={extractErrorMessage(occupancyError)} onRetry={() => refetchOccupancy()} />
        ) : (
          <ChessboardGrid
            columns={columns}
            rows={rows}
            timeZone={timeZone}
            maxHeight={isMobile ? (mobileGridMaxHeight ?? '70vh') : '70vh'}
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
                      unitId={Number(rowKey)}
                      cellWidth={cellWidth}
                      neighborBefore={blocks[index - 1]}
                      neighborAfter={blocks[index + 1]}
                      isDragSource={drag?.block.bookingId === block.bookingId}
                      onDragStart={startDrag}
                    />
                  ))}
                </>
              )
            }}
          />
        )}
      </Box>

      <BookingFormModal opened={bookingModalOpened} onClose={() => onBookingModalOpenedChange(false)} />

      {drag && <ChessboardDragPreview drag={drag} />}
      {monthNavHold && <MonthNavHoldRing hold={monthNavHold} />}
      {pendingMove && <ChessboardMoveConfirmModal pendingMove={pendingMove} onClose={closeConfirm} />}
    </Stack>
  )
}
