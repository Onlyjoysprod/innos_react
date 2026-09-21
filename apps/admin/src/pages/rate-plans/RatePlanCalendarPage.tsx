import { ActionIcon, Box, Button, Group, Loader, LoadingOverlay, Stack, Text, Title } from '@mantine/core'
import {
  useV1HotelsList,
  useV1RatePlansCalendarRetrieve,
  useV1RatePlansRetrieve,
  useV1UnitCategoriesList,
  useV1UnitsList,
  useV1UsersMeRetrieve,
} from '@innos/api'
import { IconArrowLeft, IconBabyCarriage, IconChevronLeft, IconChevronRight, IconHome, IconUser } from '@tabler/icons-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import type { CalendarDay } from '../../features/rate-plans/RatePlanDayCell'
import { RatePlanDayCell } from '../../features/rate-plans/RatePlanDayCell'
import { SetPriceModal, type SetPriceInitialValues } from '../../features/rate-plans/SetPriceModal'
import { SetRestrictionsModal, type SetRestrictionsInitialValues } from '../../features/rate-plans/SetRestrictionsModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { extractErrorMessage } from '../../shared/api/error'
import { ChessboardGrid, type ChessboardColumn } from '../../shared/ui/ChessboardGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TimezoneSelect } from '../../shared/ui/TimezoneSelect'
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

export function RatePlanCalendarPage() {
  const { t } = useTranslation()
  const { ratePlanId } = useParams()
  const id = Number(ratePlanId)

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` возвращает false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам, зависящим от act-as, тоже нужен `Boolean(me)`,
  // иначе суперпользователь без выбранного владельца отправляет их на мгновение раньше
  // и получает 400 «X-Act-As-User header required».
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  const { data: ratePlan, isLoading: isRatePlanLoading } = useV1RatePlansRetrieve(id, {
    query: { enabled: queriesEnabled },
  })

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
    { query: { enabled: queriesEnabled } },
  )
  const { data: categoriesData } = useV1UnitCategoriesList(
    { page: 1, page_size: 200 },
    { query: { enabled: queriesEnabled } },
  )
  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: queriesEnabled } })

  const [selectedTimezone, setSelectedTimezone] = useState<string | undefined>(undefined)
  const timeZone = selectedTimezone ?? me?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  const allUnits = unitsData?.results ?? []
  const attachedUnitIds = new Set((ratePlan?.unit_ids as number[] | undefined) ?? [])
  const attachedUnits = allUnits.filter((u) => attachedUnitIds.has(u.id))
  const attachedUnitOptions = attachedUnits.map((u) => ({ value: String(u.id), label: u.name }))

  const attachedUnitIdList = attachedUnits.map((u) => u.id)
  const {
    data: calendar,
    isFetching: isCalendarFetching,
    isError: isCalendarError,
    error: calendarError,
    refetch: refetchCalendar,
  } = useV1RatePlansCalendarRetrieve(
    id,
    { unit_ids: attachedUnitIdList.join(','), start_date: startDate, end_date: endDate },
    { query: { enabled: queriesEnabled && attachedUnitIdList.length > 0 } },
  )

  const baseRows = buildUnitGroupRows(attachedUnits, categoriesData?.results ?? [], hotelsData?.results ?? [], {
    standalone: t('ratePlans.calendar.standaloneGroupLabel'),
    noCategory: t('ratePlans.calendar.noCategoryGroupLabel'),
  })

  // Иконки легенды ценообразования показываются один раз на строку (рядом с названием юнита),
  // а не повторяются в каждой ячейке дня — pricing_mode/use_child_pricing являются
  // настройками уровня rate-plan, поэтому все строки на этой странице используют одну и ту же иконку(и).
  // Расположены вертикально (взрослый над ребёнком), чтобы совпадать с ценами взрослый/ребёнок,
  // которые так же расположены в каждой ячейке дня.
  const showsTwoPrices = ratePlan?.pricing_mode === 'per_guest' && Boolean(ratePlan.use_child_pricing)
  const pricingIcon =
    showsTwoPrices ? (
      <Stack gap={1} align="center" style={{ flexShrink: 0 }}>
        <IconUser size={12} />
        <IconBabyCarriage size={12} />
      </Stack>
    ) : ratePlan?.pricing_mode === 'per_unit' ? (
      <IconHome size={12} style={{ flexShrink: 0 }} />
    ) : null

  const rows = pricingIcon
    ? baseRows.map((row) =>
        row.type === 'item'
          ? {
              ...row,
              label: (
                <Group justify="space-between" wrap="nowrap" gap={4} style={{ width: '100%' }}>
                  <Text size="sm" truncate>
                    {row.label}
                  </Text>
                  {pricingIcon}
                </Group>
              ),
            }
          : row,
      )
    : baseRows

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

  const [priceModalOpened, setPriceModalOpened] = useState(false)
  const [priceModalInitial, setPriceModalInitial] = useState<SetPriceInitialValues | undefined>(undefined)
  const [restrictionsModalOpened, setRestrictionsModalOpened] = useState(false)
  const [restrictionsModalInitial, setRestrictionsModalInitial] = useState<
    SetRestrictionsInitialValues | undefined
  >(undefined)

  const openPriceModal = (initial?: SetPriceInitialValues) => {
    setPriceModalInitial(initial)
    setPriceModalOpened(true)
  }
  const openRestrictionsModal = (initial?: SetRestrictionsInitialValues) => {
    setRestrictionsModalInitial(initial)
    setRestrictionsModalOpened(true)
  }

  function findPriceRange(unitId: number, dateIso: string): [string, string] {
    const unitCalendar = calendar?.[String(unitId)]
    const periodId = unitCalendar?.[dateIso]?.period_id
    if (periodId == null) return [dateIso, dateIso]
    const index = dayKeys.indexOf(dateIso)
    let start = index
    while (start > 0 && unitCalendar?.[dayKeys[start - 1]]?.period_id === periodId) start -= 1
    let end = index
    while (end < dayKeys.length - 1 && unitCalendar?.[dayKeys[end + 1]]?.period_id === periodId) end += 1
    return [dayKeys[start], dayKeys[end]]
  }

  function findRestrictionsRange(unitId: number, dateIso: string): [string, string] {
    const unitCalendar = calendar?.[String(unitId)]
    const restrictionId = unitCalendar?.[dateIso]?.restriction_id
    if (restrictionId == null) return [dateIso, dateIso]
    const index = dayKeys.indexOf(dateIso)
    let start = index
    while (start > 0 && unitCalendar?.[dayKeys[start - 1]]?.restriction_id === restrictionId) start -= 1
    let end = index
    while (end < dayKeys.length - 1 && unitCalendar?.[dayKeys[end + 1]]?.restriction_id === restrictionId) end += 1
    return [dayKeys[start], dayKeys[end]]
  }

  const handleGoPrevMonth = () => setCursor((c) => addMonths(c.year, c.month, -1))
  const handleGoNextMonth = () => setCursor((c) => addMonths(c.year, c.month, 1))

  if (blockedForSuperuser) {
    return <NoOwnerSelectedNotice />
  }

  if (isRatePlanLoading || !ratePlan) {
    return <Loader />
  }

  return (
    <Stack gap="md">
      <Group gap="xs">
        <ActionIcon component={Link} to="/admin/rate-plans" variant="subtle">
          <IconArrowLeft size={18} />
        </ActionIcon>
        <Title order={2}>
          {t('ratePlans.calendar.title')} — {ratePlan.name}
        </Title>
      </Group>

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
            units={attachedUnits}
          />
        </Group>
        <Group gap="xs">
          <Button variant="default" onClick={() => openPriceModal()}>
            {t('ratePlans.calendar.setPricesTitle')}
          </Button>
          <Button variant="default" onClick={() => openRestrictionsModal()}>
            {t('ratePlans.calendar.setRestrictionsTitle')}
          </Button>
        </Group>
      </Group>

      <Box pos="relative">
        <LoadingOverlay visible={isCalendarFetching} zIndex={100} overlayProps={{ blur: 1 }} />
        {isCalendarError ? (
          <QueryErrorState message={extractErrorMessage(calendarError)} onRetry={() => refetchCalendar()} />
        ) : (
          <ChessboardGrid
            columns={columns}
            rows={rows}
            timeZone={timeZone}
            renderCell={(rowKey, columnKey) => {
              const unitId = Number(rowKey)
              const day = calendar?.[String(unitId)]?.[columnKey] as CalendarDay | undefined
              const isAttached = attachedUnitIds.has(unitId)
              return (
                <RatePlanDayCell
                  ratePlanId={id}
                  unitId={unitId}
                  dateIso={columnKey}
                  isAttached={isAttached}
                  day={day}
                  earlyCheckinEnabled={Boolean(ratePlan.early_checkin_enabled)}
                  lateCheckoutEnabled={Boolean(ratePlan.late_checkout_enabled)}
                  onEditPriceRange={() => {
                    const [start, end] = findPriceRange(unitId, columnKey)
                    openPriceModal({
                      range: [start, end],
                      price: day?.price ?? undefined,
                      childPrice: day?.child_price ?? undefined,
                      unitIds: [unitId],
                    })
                  }}
                  onEditRestrictionsRange={() => {
                    const [start, end] = findRestrictionsRange(unitId, columnKey)
                    openRestrictionsModal({
                      range: [start, end],
                      salesClosed: day?.sales_closed,
                      checkinClosed: day?.checkin_closed,
                      earlyCheckinAllowed: day?.early_checkin_allowed,
                      lateCheckoutAllowed: day?.late_checkout_allowed,
                      unitIds: [unitId],
                    })
                  }}
                />
              )
            }}
          />
        )}
      </Box>

      <SetPriceModal
        opened={priceModalOpened}
        onClose={() => setPriceModalOpened(false)}
        ratePlanId={id}
        useChildPricing={Boolean(ratePlan.use_child_pricing)}
        unitOptions={attachedUnitOptions}
        initialValues={priceModalInitial}
        currency={attachedUnits[0]?.currency}
      />
      <SetRestrictionsModal
        opened={restrictionsModalOpened}
        onClose={() => setRestrictionsModalOpened(false)}
        ratePlanId={id}
        earlyCheckinEnabled={Boolean(ratePlan.early_checkin_enabled)}
        lateCheckoutEnabled={Boolean(ratePlan.late_checkout_enabled)}
        unitOptions={attachedUnitOptions}
        initialValues={restrictionsModalInitial}
      />
    </Stack>
  )
}
