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
  // Владеет этим DashboardPage (не этот компонент), чтобы мобильная кнопка
  // «Добавить бронирование» — перенесённая наверх рядом с заголовком
  // страницы, см. DashboardPage.tsx — могла открывать ту же модалку, что и
  // собственная десктопная кнопка этого компонента.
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
  // Сохраняется как ?month=YYYY-MM (нумерация с 1, в отличие от
  // внутреннего поля month ниже, которое с 0), чтобы обновление страницы —
  // или шаринг/добавление URL в закладки — сохраняло тот месяц, который
  // просматривался, вместо того чтобы всегда возвращаться к текущему.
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

  // Фильтры видимости строк — чисто на клиенте, по тем отелям/категориям,
  // которые реально содержатся в уже загруженных юнитах («по найденным
  // результатам»). Переключатель отеля скрывает ВСЕ юниты этого отеля
  // независимо от категории; переключатель категории скрывает только
  // юниты этой категории в остальном видимом отеле.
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
  // Архивные юниты (is_active=false) исключены из списка по умолчанию —
  // вообще запрашиваются только когда включён переключатель ниже, и
  // рендерятся одной плоской группой внизу (см. archivedRows), а не
  // встраиваются в обычную группировку по отелю/категории, поскольку они
  // сохраняются только ради старых бронирований, а не как часть реальной
  // структуры инвентаря владельца.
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

  // Опции фильтра строятся из ПОЛНОГО (нефильтрованного) списка юнитов,
  // чтобы отключённые отель/категория не заставляли исчезать свой же
  // чекбокс.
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
    // keepPreviousData здесь важен именно для перетаскивания через границу
    // месяца — без него сетка бы очищалась посреди перетаскивания каждый
    // раз, когда автопереключение месяца делает повторный запрос, вместо
    // того чтобы тихо подменяться на месте.
    { query: { enabled: queriesEnabled, placeholderData: keepPreviousData } },
  )

  const { data: pricingAvailability } = useV1BookingsPricingAvailabilityRetrieve(
    { start_date: startDate, end_date: endDate, include_archived: showArchived || undefined },
    { query: { enabled: queriesEnabled } },
  )

  // Те же границы [minYear, maxYear], которые select года ниже предлагает
  // как варианты — вычисляются здесь заранее, чтобы handleNavigateMonth
  // (шевроны + переключение месяца удержанием, которое их разделяет) тоже
  // мог по ним ограничиваться. Без этого шевроны/удержание могли бы увести
  // курсор на год за пределами этого диапазона (например, 2028, когда
  // выбираемы только 2026-2027) — сетка продолжала бы прекрасно рендерить
  // occupancy этого месяца, но select года над ней не имел бы, что
  // показать как выбранное, молча рассинхронизировавшись с тем, что
  // реально на экране.
  const currentYear = new Date().getFullYear()
  const accountYear = me?.created_at ? new Date(me.created_at).getFullYear() : currentYear
  const minYear = Math.min(accountYear, currentYear)
  const maxYear = currentYear + 1

  // Функциональное обновление — это самое замыкание захватывается ОДИН раз
  // жестом перетаскивания на шахматке (useChessboardDrag читает его через
  // onNavigateMonth) и может срабатывать многократно в рамках одного жеста
  // (удержание на шевроне продолжает переключать месяцы, пока указатель не
  // отпущен). Чтение `cursor` напрямую здесь повторялось бы от значения на
  // момент начала перетаскивания, а не от того, куда оно реально дошло с
  // тех пор — каждое повторение вычисляло бы ОДИН И ТОТ ЖЕ целевой месяц
  // вместо продвижения дальше, а это именно баг «застревание после одного
  // переключения», который это исправляет. minYear/maxYear безопасно
  // захватывать обычным способом (не через апдейтер) — в отличие от
  // `cursor`, они не должны меняться посреди жеста.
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

  // Синхронизируется отдельно (не внутри апдейтера setCursor выше),
  // поскольку функции-апдейтеры в dev выполняются под двойным вызовом
  // StrictMode — вызов setSearchParams изнутри такой функции задвоил бы
  // запись в URL.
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

  // Обычный выпадающий список для перехода к году, а не ещё одна пара
  // шевронов — только варианты, от года создания аккаунта (до него
  // нечего смотреть) до года вперёд от текущего (бронирования регулярно
  // делают настолько заранее). Намеренно полностью вне механики
  // перетаскивания на шахматке (никакого хука в духе data-month-nav в
  // useChessboardDrag) — в отличие от шевронов месяца, наведение на него
  // посреди перетаскивания намеренно ничего не делает.
  const yearOptions = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(minYear + i))
  const handleYearChange = (value: string | null) => {
    if (value) setCursor((c) => ({ year: Number(value), month: c.month }))
  }

  // Та же идея, что и у select года — обычный список для перехода,
  // независимый от собственного поведения шевронов «удержание для
  // переключения» (data-month-nav) и никак с ним не связанный, намеренно.
  const monthOptions = Array.from({ length: MONTH_COUNT }, (_, month) => ({
    value: String(month),
    label: formatMonthName(month),
  }))
  const handleMonthChange = (value: string | null) => {
    if (value) setCursor((c) => ({ year: c.year, month: Number(value) }))
  }

  // На мобильном сетка ограничена тем вертикальным пространством, что
  // реально остаётся под ней (шапка/вкладки/навигация по месяцам/легенда),
  // так что СТРАНИЦА никогда не скроллится — скроллится только собственный
  // overflow:auto блок сетки, в обоих направлениях. Измеряется через
  // собственную позицию обёртки, а не через вручную просуммированные
  // фиксированные высоты, поскольку контент над ней (длины i18n-строк,
  // перенос select таймзоны) не имеет фиксированной, предсказуемой высоты.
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
  // На лучшее усилие — покрывает только текущее загруженное окно occupancy
  // (видимый месяц), так что сброс за границу месяца, которая только что
  // автоматически переключилась, локально проверить нельзя, и это
  // проваливается в «доступно» (бэкенд всё равно по-настоящему валидирует;
  // смысл этого — поймать распространённый, очевидно обречённый случай в
  // пределах той же страницы до того, как беспокоить пользователя
  // модалкой).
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
      // Зеркально отражает особый случай earlyCheckinArrivalDates из
      // EditDatesModal — сетка занятости никогда не помечает сам день
      // чекаута (get_occupancy_by_unit ничего туда не добавляет для
      // обычного пребывания по ночам), поэтому один только цикл выше
      // пропустил бы чекаут, попадающий точно на день check_in соседа. Эту
      // же границу могут отклонить два НЕЗАВИСИМЫХ правила бэкенда, и
      // достаточно любого из них: is_available_for_dates отклоняет её,
      // когда у СОСЕДА есть одобренный ранний заезд (безусловно
      // относительно собственных флагов этого бронирования) — а
      // is_late_checkout_allowed отдельно отклоняет её всякий раз, когда у
      // САМОГО этого бронирования есть одобренный поздний выезд,
      // независимо от флагов соседа (эта валидация перезапускается при
      // каждом сохранении, поскольку сериализатор переносит
      // requested_late_checkout из существующего экземпляра, даже когда
      // обычное перемещение/изменение размера вообще не трогает это поле).
      const checkoutDayInfo = unitOccupancy[checkOut]
      if (
        checkoutDayInfo != null &&
        checkoutDayInfo.booking_id !== excludeBookingId &&
        checkoutDayInfo.check_in === checkOut &&
        (checkoutDayInfo.requested_early_checkin || requestedLateCheckout)
      ) {
        return false
      }
      // Симметричный случай на ДРУГОЙ границе: собственный одобренный
      // поздний выезд соседа (get_occupancy_by_unit уже расширяет его
      // занятые дни, включая его собственный check_out, так что обычный
      // цикл выше уже ловит эту половину — здесь ничего дополнительного не
      // нужно) ИЛИ собственный одобренный ранний заезд этого бронирования,
      // попадающий на обычный чекаут соседа, который цикл вообще не может
      // увидеть (этот день ни для кого не занят в сетке, поскольку
      // обычный чекаут не расходует ночь), но is_early_checkin_allowed
      // отклоняет это безусловно, независимо от флагов соседа. Информация
      // о соседе находится в дне ПЕРЕД этим checkIn (его собственная
      // последняя занятая ночь), а не в самом checkIn.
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
            // Подсказка о том, что наведение сюда что-то делает, пока
            // бронирование перетаскивается — но только для kind: 'move',
            // шевроны не являются целью для удержания-переключения во
            // время resize (см. собственную проверку kind === 'move' у
            // tick() на checkMonthNavHold в useChessboardDrag).
            className={drag?.kind === 'move' ? 'chessboard-month-nav-glow' : undefined}
          >
            <IconChevronLeft size={16} />
          </ActionIcon>
          {/* Только для мобильных — расположен между шевроном «назад» и
              самим месяцем, а не в начале всей строки (место для десктопа,
              выше), чтобы не соперничать с шевроном за один и тот же край
              узкого экрана. Жертвует идеальным центрированием текста
              месяца (перед ним теперь есть select, но после — ничего), и
              это нормально — читаемость и доступность здесь важнее
              центрирования. */}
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
            // Без шеврона — здесь нет реальной необходимости в визуальной
            // подсказке выпадающего списка (у всей строки уже есть два
            // гораздо более очевидных элемента по обеим сторонам), а
            // rightSectionWidth={0} вдобавок возвращает то место, которое
            // иначе было бы зарезервировано, и это иначе заметно сдвигало
            // центрированный текст месяца влево от истинного центра на
            // мобильном.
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
        {/* Мобильный эквивалент находится рядом с заголовком страницы — см. DashboardPage.tsx */}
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
              // Занятые даты перекрываются оверлеем блоков бронирований,
              // отрендеренным поверх (renderRowOverlay ниже), так что эта
              // подсветка проступает только на действительно свободных, но
              // недоступных для продажи ячейках.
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
