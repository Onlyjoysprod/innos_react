import { ActionIcon, Badge, Box, Button, Card, Drawer, Group, LoadingOverlay, Pagination, Select, Stack, Text, TextInput, Title } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { useDebouncedValue, useDisclosure, useElementSize } from '@mantine/hooks'
import { BookingStatusEnum, useV1HotelsList, useV1UsersMeRetrieve, type Booking } from '@innos/api'
import { IconFilter, IconPlus, IconSearch } from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useBooking, useBookingsList } from '../../features/bookings/api'
import { BookingDetailsTrigger } from '../../features/bookings/BookingDetailsTrigger'
import { BookingFormModal } from '../../features/bookings/BookingFormModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { extractErrorMessage } from '../../shared/api/error'
import { getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { currencySymbol, formatMoney, formatNumber } from '../../shared/utils/currency'
import { formatDateRu, formatDateTimeRu } from '../../shared/utils/date'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'

const gridColumns = '1.2fr 1.3fr 1.1fr 1fr 1fr 1fr'

// paid_amount (ручной) и service_fee_paid_amount — отдельные поля на backend
// (разные деньги — собственные владельца vs сервисный сбор платформы),
// суммируются здесь только ради этой компактной цифры "оплачено/итого";
// сервисный сбор всё равно получает свою собственную приглушённую строку чуть
// ниже, чтобы не быть скрытым.
function formatPaidTotal(booking: Booking): string {
  const symbol = currencySymbol(booking.currency)
  const paid = Number(booking.paid_amount ?? 0) + Number(booking.service_fee_paid_amount ?? 0)
  const base = `${formatNumber(paid)} / ${formatNumber(booking.total_price)}`
  return symbol ? `${base} ${symbol}` : base
}

function guestName(booking: Booking): string {
  return booking.main_guest?.full_name ?? '—'
}

export function BookingsListPage() {
  const { t } = useTranslation()

  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [statusFilter, setStatusFilter] = useState<string | null>(null)
  const [hotelFilter, setHotelFilter] = useState<string | null>(null)
  const [checkInRange, setCheckInRange] = useState<[string | null, string | null]>([null, null])
  const [createdAtRange, setCreatedAtRange] = useState<[string | null, string | null]>([null, null])
  const [page, setPage] = useState(1)

  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [filtersOpened, { open: openFilters, close: closeFilters }] = useDisclosure(false)
  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` даёт false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам в рамках act-as тоже нужен
  // `Boolean(me)`, иначе суперпользователь без выбранного владельца
  // отправляет их на такт раньше и получает 400 "X-Act-As-User header required".
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  // Прямая ссылка из уведомления (см. features/notifications/targetPath.ts)
  // — у списка бронирований нет параметра фильтра по id на backend, поэтому
  // вместо обычного постраничного запроса это загружает конкретное
  // бронирование напрямую по id и показывает его как "отфильтрованный" список
  // из одной строки. Очищается из URL кнопкой ниже, чтобы не залипало при
  // обновлении страницы/навигации назад.
  const [searchParams, setSearchParams] = useSearchParams()
  const bookingIdParam = searchParams.get('booking_id')
  const bookingIdFilter = bookingIdParam && Number.isFinite(Number(bookingIdParam)) ? Number(bookingIdParam) : undefined
  const clearBookingIdFilter = () => {
    setSearchParams(
      (prev) => {
        prev.delete('booking_id')
        return prev
      },
      { replace: true },
    )
  }

  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: queriesEnabled } })
  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({ value: String(h.id), label: h.name }))

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useBookingsList(
    {
      search: debouncedSearch || undefined,
      status: statusFilter ?? undefined,
      hotel_id: hotelFilter ? Number(hotelFilter) : undefined,
      check_in_after: checkInRange[0] ?? undefined,
      check_in_before: checkInRange[1] ?? undefined,
      created_at_after: createdAtRange[0] ?? undefined,
      created_at_before: createdAtRange[1] ?? undefined,
      page,
    },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled && bookingIdFilter == null } },
  )

  const singleBookingQuery = useBooking(bookingIdFilter ?? 0, {
    query: { enabled: bookingIdFilter != null && queriesEnabled },
  })

  const isSingleView = bookingIdFilter != null
  const displayedBookings = isSingleView
    ? singleBookingQuery.data
      ? [singleBookingQuery.data]
      : []
    : (data?.results ?? [])
  const effectiveIsLoading = isSingleView ? singleBookingQuery.isLoading : isLoading
  const effectiveIsFetching = isSingleView ? singleBookingQuery.isFetching : isFetching
  const effectiveIsError = isSingleView ? singleBookingQuery.isError : isError
  const effectiveError = isSingleView ? singleBookingQuery.error : error
  const effectiveRefetch = isSingleView ? singleBookingQuery.refetch : refetch

  const totalPages = !isSingleView && data ? Math.ceil(data.count / 20) : 0

  const renderPaymentExtras = (booking: Booking) => (
    <>
      {Number(booking.service_fee_paid_amount) > 0 && (
        <Text size="xs" c="dimmed">
          {t('bookings.list.serviceFeePaidLabel', {
            amount: formatMoney(booking.service_fee_paid_amount, booking.currency),
          })}
        </Text>
      )}
      {booking.status === 'canceled' && booking.owner_settlement_amount_at_cancellation != null && (
        <Text size="xs" c="dimmed">
          {t('bookings.list.ownerSettlementLabel', {
            amount: formatMoney(booking.owner_settlement_amount_at_cancellation, booking.currency),
          })}
        </Text>
      )}
      {booking.status === 'canceled' &&
        booking.manual_refund_amount_at_cancellation != null &&
        Number(booking.manual_refund_amount_at_cancellation) > 0 && (
          <Text size="xs" c="dimmed">
            {t('bookings.list.refundedLabel', {
              amount: formatMoney(booking.manual_refund_amount_at_cancellation, booking.currency),
            })}
          </Text>
        )}
    </>
  )

  const statusOptions = Object.values(BookingStatusEnum).map((value) => ({
    value,
    label: t(`bookings.status.${value}`),
  }))

  // fullWidth: true внутри мобильного Drawer с фильтрами (вертикальный Stack,
  // где каждое поле должно занимать всю ширину) — false в десктопной toolbar
  // Group, где ограничения maw держат строку компактной.
  const renderFilterFields = (fullWidth: boolean) => (
    <>
      <TextInput
        placeholder={t('bookings.list.searchPlaceholder')}
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(event) => {
          setSearch(event.currentTarget.value)
          setPage(1)
        }}
        maw={fullWidth ? undefined : 280}
        style={fullWidth ? undefined : { flex: 1 }}
      />
      <Select
        placeholder={t('bookings.list.statusFilterPlaceholder')}
        clearable
        data={statusOptions}
        value={statusFilter}
        onChange={(value) => {
          setStatusFilter(value)
          setPage(1)
        }}
        maw={fullWidth ? undefined : 220}
      />
      <Select
        placeholder={t('bookings.list.hotelFilterPlaceholder')}
        clearable
        data={hotelOptions}
        value={hotelFilter}
        onChange={(value) => {
          setHotelFilter(value)
          setPage(1)
        }}
        maw={fullWidth ? undefined : 220}
      />
      <DatePickerInput
        type="range"
        placeholder={t('bookings.list.checkInRangePlaceholder')}
        valueFormat="DD.MM.YYYY"
        value={checkInRange}
        onChange={(value) => {
          setCheckInRange(value as [string | null, string | null])
          setPage(1)
        }}
        clearable
        maw={fullWidth ? undefined : 260}
      />
      <DatePickerInput
        type="range"
        placeholder={t('bookings.list.createdAtRangePlaceholder')}
        valueFormat="DD.MM.YYYY"
        value={createdAtRange}
        onChange={(value) => {
          setCreatedAtRange(value as [string | null, string | null])
          setPage(1)
        }}
        clearable
        maw={fullWidth ? undefined : 260}
      />
    </>
  )

  return (
    <Stack gap="md">
      <Box
        ref={toolbarRef}
        style={{
          position: 'sticky',
          top: 'var(--app-shell-header-height)',
          zIndex: 10,
          backgroundColor: 'var(--mantine-color-body)',
          borderBottom: '1px solid var(--mantine-color-default-border)',
        }}
      >
        <Stack gap="sm" pt="md" pb="sm">
          <Group justify="space-between">
            <Title order={2}>{t('nav.bookings')}</Title>
            <Group gap="xs">
              {!isSingleView && (
                <ActionIcon
                  variant="default"
                  size="lg"
                  hiddenFrom="sm"
                  onClick={openFilters}
                  aria-label={t('bookings.list.filtersButton')}
                >
                  <IconFilter size={16} />
                </ActionIcon>
              )}
              <Button leftSection={<IconPlus size={16} />} onClick={openForm} disabled={blockedForSuperuser}>
                {t('bookings.addBookingButton')}
              </Button>
            </Group>
          </Group>

          {isSingleView ? (
            <Group justify="space-between">
              <Text size="sm" c="dimmed">
                {t('bookings.list.filteredByNotificationLabel', {
                  number: singleBookingQuery.data?.booking_number ?? bookingIdFilter,
                })}
              </Text>
              <Button variant="subtle" size="compact-sm" onClick={clearBookingIdFilter}>
                {t('bookings.list.clearNotificationFilterButton')}
              </Button>
            </Group>
          ) : (
            <Group visibleFrom="sm">{renderFilterFields(false)}</Group>
          )}
        </Stack>
      </Box>

      <Drawer
        opened={filtersOpened}
        onClose={closeFilters}
        position="right"
        title={t('bookings.list.filtersButton')}
        hiddenFrom="sm"
        size="85%"
      >
        <Stack>
          {renderFilterFields(true)}
          <Button onClick={closeFilters}>{t('common.apply')}</Button>
        </Stack>
      </Drawer>

      <Box pos="relative">
        {blockedForSuperuser && <NoOwnerSelectedNotice />}

        {!blockedForSuperuser && (
          <>
            <LoadingOverlay visible={effectiveIsFetching} zIndex={100} overlayProps={{ blur: 1 }} />

            {/* Десктоп/планшет: grid-"таблица" с прилипающей строкой заголовка */}
            <Box visibleFrom="sm">
              <Box
                style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}
              >
                <Text fw={600} size="sm">{t('bookings.list.columnGuest')}</Text>
                <Text fw={600} size="sm">{t('bookings.list.columnUnit')}</Text>
                <Text fw={600} size="sm">{t('bookings.list.columnCheckInOut')}</Text>
                <Text fw={600} size="sm">{t('bookings.list.columnCreatedAt')}</Text>
                <Text fw={600} size="sm">{t('bookings.list.columnStatus')}</Text>
                <Text fw={600} size="sm">{t('bookings.list.columnPayment')}</Text>
              </Box>
              {displayedBookings.map((booking) => (
                <BookingDetailsTrigger key={booking.id} bookingId={booking.id}>
                  <Box className="list-grid-row" style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}>
                    <div>
                      <Text size="sm">{guestName(booking)}</Text>
                      <Text size="xs" c="dimmed">{booking.booking_number}</Text>
                    </div>
                    <div>
                      <Text size="sm">{booking.unit_data?.name ?? '—'}</Text>
                      <Text size="xs" c="dimmed">{booking.unit_data?.hotel?.name ?? '—'}</Text>
                    </div>
                    <Text size="sm">
                      {formatDateRu(booking.check_in)} – {formatDateRu(booking.check_out)}
                    </Text>
                    <Text size="sm">{formatDateTimeRu(booking.created_at)}</Text>
                    <Badge
                      color={getBookingStatusColorName(booking.status, booking.amount_due)}
                      variant="light"
                      style={{ justifySelf: 'start' }}
                    >
                      {t(`bookings.status.${booking.status}`)}
                    </Badge>
                    <div>
                      <Text size="sm">
                        {formatPaidTotal(booking)}
                      </Text>
                      {renderPaymentExtras(booking)}
                    </div>
                  </Box>
                </BookingDetailsTrigger>
              ))}
            </Box>

            {/* Мобильный: список карточек вместо тесной/скроллящейся таблицы */}
            <Stack gap="xs" hiddenFrom="sm">
              {displayedBookings.map((booking) => (
                <BookingDetailsTrigger key={booking.id} bookingId={booking.id}>
                  <Card withBorder padding="sm">
                    <Group justify="space-between" wrap="nowrap" align="flex-start">
                      <div>
                        <Text fw={500} size="sm">{guestName(booking)}</Text>
                        <Text size="xs" c="dimmed">
                          {booking.unit_data?.name ?? '—'} · {booking.unit_data?.hotel?.name ?? '—'}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {formatDateRu(booking.check_in)} – {formatDateRu(booking.check_out)}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {t('bookings.list.createdAtLabel', { date: formatDateTimeRu(booking.created_at) })}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {formatPaidTotal(booking)}
                        </Text>
                        {renderPaymentExtras(booking)}
                      </div>
                      <Badge color={getBookingStatusColorName(booking.status, booking.amount_due)} variant="light">
                        {t(`bookings.status.${booking.status}`)}
                      </Badge>
                    </Group>
                  </Card>
                </BookingDetailsTrigger>
              ))}
            </Stack>

            {effectiveIsError && (
              <QueryErrorState message={extractErrorMessage(effectiveError)} onRetry={() => effectiveRefetch()} />
            )}

            {!effectiveIsError && !effectiveIsLoading && displayedBookings.length === 0 && (
              <Text c="dimmed" ta="center" mt="md">
                {t('bookings.list.empty')}
              </Text>
            )}

            {totalPages > 1 && (
              <Group justify="center" mt="md">
                <Pagination value={page} onChange={setPage} total={totalPages} />
              </Group>
            )}
          </>
        )}
      </Box>

      <BookingFormModal opened={formOpened} onClose={closeForm} />
    </Stack>
  )
}
