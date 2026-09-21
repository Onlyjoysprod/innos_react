import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Drawer,
  Group,
  LoadingOverlay,
  Pagination,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { useDebouncedValue, useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import {
  BookingStatusEnum,
  PaymentStatusEnum,
  PaymentTypeEnum,
  useV1PaymentsList,
  useV1UsersMeRetrieve,
  type Payment,
  type V1PaymentsListParams,
} from '@innos/api'
import {
  IconCash,
  IconCheck,
  IconDownload,
  IconFilter,
  IconMailForward,
  IconPlayerPlay,
  IconReceiptRefund,
  IconX,
} from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import {
  downloadPaymentsExport,
  useCancelPayment,
  useRefundPayment,
  useRequestRefundPayment,
  useRetryPayment,
} from '../../features/payments/api'
import { BalanceTransactionsTab } from '../../features/payments/BalanceTransactionsTab'
import { RefundPaymentModal } from '../../features/payments/RefundPaymentModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { formatMoney } from '../../shared/utils/currency'
import { formatDateTimeRu } from '../../shared/utils/date'

const gridColumns = '1.3fr 1.2fr 1fr 1fr 1.3fr 150px'

const RETRYABLE_STATUSES = new Set<string>([PaymentStatusEnum.created, PaymentStatusEnum.failed])
const CANCELABLE_STATUSES = new Set<string>([PaymentStatusEnum.created, PaymentStatusEnum.pending])
// Настоящий возврат (только manual — service_fee даёт 403 обычному владельцу,
// см. комментарий useRefundPayment в features/payments/api.ts).
const REFUNDABLE_STATUSES = new Set<string>([
  PaymentStatusEnum.paid,
  PaymentStatusEnum.refund_pending,
])

const STATUS_COLORS: Record<string, string> = {
  created: 'gray',
  pending: 'yellow',
  paid: 'green',
  failed: 'red',
  canceled: 'gray',
  refund_pending: 'orange',
  refunded: 'blue',
}

export function PaymentsListPage() {
  const { t } = useTranslation()

  const [activeTab, setActiveTab] = useState<string | null>('payments')
  const [page, setPage] = useState(1)
  const [paymentType, setPaymentType] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [bookingNumber, setBookingNumber] = useState('')
  const [debouncedBookingNumber] = useDebouncedValue(bookingNumber, 300)
  const [dateRange, setDateRange] = useState<[string | null, string | null]>([null, null])

  const [filtersOpened, { open: openFilters, close: closeFilters }] = useDisclosure(false)
  const { ref: tabsListRef, height: tabsListHeight } = useElementSize()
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
  // — booking_id является настоящим, уже поддерживаемым фильтром, независимым
  // от видимого текстового поля "номер бронирования" выше.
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
    setPage(1)
  }

  const queryParams: V1PaymentsListParams = {
    page,
    payment_type: paymentType ? (paymentType as V1PaymentsListParams['payment_type']) : undefined,
    status: status ? (status as V1PaymentsListParams['status']) : undefined,
    booking_number: debouncedBookingNumber || undefined,
    booking_id: bookingIdFilter,
    created_after: dateRange[0] ?? undefined,
    created_before: dateRange[1] ?? undefined,
  }

  const { data, isLoading, isFetching, isError, error, refetch } = useV1PaymentsList(queryParams, {
    query: { placeholderData: keepPreviousData, enabled: queriesEnabled },
  })

  const retryMutation = useRetryPayment()
  const cancelMutation = useCancelPayment()
  const refundMutation = useRefundPayment()
  const requestRefundMutation = useRequestRefundPayment()

  const handleRetry = async (payment: Payment) => {
    try {
      await retryMutation.mutateAsync(payment.id)
      notifications.show({ color: 'green', message: t('payments.list.retrySuccessMessage') })
    } catch (err) {
      notifications.show({ color: 'red', message: extractErrorMessage(err) })
    }
  }

  const handleCancel = (payment: Payment) => {
    modals.openConfirmModal({
      title: t('payments.list.cancelConfirmTitle'),
      children: <Text size="sm">{t('payments.list.cancelConfirmBody')}</Text>,
      labels: { confirm: t('common.confirm'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await cancelMutation.mutateAsync(payment.id)
          notifications.show({ color: 'green', message: t('payments.list.cancelSuccessMessage') })
        } catch (err) {
          notifications.show({ color: 'red', message: extractErrorMessage(err) })
        }
      },
    })
  }

  const [refundModalPayment, setRefundModalPayment] = useState<Payment | null>(null)

  const handleRequestRefund = (payment: Payment) => {
    modals.openConfirmModal({
      title: t('payments.list.requestRefundConfirmTitle'),
      children: <Text size="sm">{t('payments.list.requestRefundConfirmBody')}</Text>,
      labels: { confirm: t('common.confirm'), cancel: t('common.cancel') },
      onConfirm: async () => {
        try {
          await requestRefundMutation.mutateAsync(payment.id)
          notifications.show({
            color: 'green',
            message: t('payments.list.requestRefundSuccessMessage'),
          })
        } catch (err) {
          notifications.show({ color: 'red', message: extractErrorMessage(err) })
        }
      },
    })
  }

  // Только для суперпользователя: реально исполняет возврат service_fee
  // (POST /refund/, тот же вызов, что и handleRefund), после того как
  // поддержка рассмотрела запрос владельца из handleRequestRefund. Здесь
  // настоящие деньги проходят через эквайринг-провайдера, в отличие от чисто
  // бухгалтерского возврата manual-платежа — отсюда другой текст подтверждения.
  const handleApproveRefund = (payment: Payment) => {
    modals.openConfirmModal({
      title: t('payments.list.approveRefundConfirmTitle'),
      children: (
        <Text size="sm">
          {t('payments.list.approveRefundConfirmBody', {
            amount: formatMoney(payment.amount, payment.currency),
          })}
        </Text>
      ),
      labels: { confirm: t('common.confirm'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await refundMutation.mutateAsync(payment.id)
          notifications.show({ color: 'green', message: t('payments.list.approveRefundSuccessMessage') })
        } catch (err) {
          notifications.show({ color: 'red', message: extractErrorMessage(err) })
        }
      },
    })
  }

  const handleExport = async () => {
    try {
      await downloadPaymentsExport(queryParams)
    } catch (err) {
      notifications.show({ color: 'red', message: extractErrorMessage(err) })
    }
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  const typeOptions = Object.values(PaymentTypeEnum).map((value) => ({
    value,
    label: t(`payments.type.${value}`),
  }))
  const statusOptions = Object.values(PaymentStatusEnum).map((value) => ({
    value,
    label: t(`payments.status.${value}`),
  }))

  const renderActions = (payment: Payment) => (
    <Group gap="xs" justify="flex-end" wrap="nowrap">
      {RETRYABLE_STATUSES.has(payment.status ?? '') && (
        <Tooltip label={t('payments.list.retryButton')}>
          <ActionIcon
            variant="subtle"
            onClick={() => handleRetry(payment)}
            loading={retryMutation.isPending}
          >
            <IconPlayerPlay size={16} />
          </ActionIcon>
        </Tooltip>
      )}
      {CANCELABLE_STATUSES.has(payment.status ?? '') &&
        payment.payment_type !== PaymentTypeEnum.subscription && (
          <Tooltip label={t('payments.list.cancelButton')}>
            <ActionIcon variant="subtle" color="red" onClick={() => handleCancel(payment)}>
              <IconX size={16} />
            </ActionIcon>
          </Tooltip>
        )}
      {REFUNDABLE_STATUSES.has(payment.status ?? '') &&
        payment.payment_type === PaymentTypeEnum.manual && (
          <Tooltip label={t('payments.list.refundButton')}>
            <ActionIcon variant="subtle" color="orange" onClick={() => setRefundModalPayment(payment)}>
              <IconReceiptRefund size={16} />
            </ActionIcon>
          </Tooltip>
        )}
      {payment.payment_type === PaymentTypeEnum.service_fee &&
        payment.status === PaymentStatusEnum.paid &&
        payment.booking_status === BookingStatusEnum.canceled &&
        (payment.refund_requested_at ? (
          <Tooltip
            label={t('payments.list.requestRefundAlreadySent', {
              date: formatDateTimeRu(payment.refund_requested_at),
            })}
          >
            <ActionIcon variant="subtle" color="gray" disabled>
              <IconCheck size={16} />
            </ActionIcon>
          </Tooltip>
        ) : (
          <Tooltip label={t('payments.list.requestRefundButton')}>
            <ActionIcon
              variant="subtle"
              color="orange"
              onClick={() => handleRequestRefund(payment)}
            >
              <IconMailForward size={16} />
            </ActionIcon>
          </Tooltip>
        ))}
      {payment.payment_type === PaymentTypeEnum.service_fee &&
        payment.status === PaymentStatusEnum.paid &&
        payment.booking_status === BookingStatusEnum.canceled &&
        Boolean(payment.refund_requested_at) &&
        me?.is_superuser && (
          <Tooltip label={t('payments.list.approveRefundButton')}>
            <ActionIcon variant="subtle" color="red" onClick={() => handleApproveRefund(payment)}>
              <IconCash size={16} />
            </ActionIcon>
          </Tooltip>
        )}
    </Group>
  )

  // Статус переключается на `refunded` только когда refunded_amount полностью
  // покрывает amount — частичный возврат остаётся `paid` (отдельного статуса
  // "частично возвращено" по дизайну нет), поэтому здесь сравниваются сами
  // суммы напрямую, а не статус.
  const renderRefundInfo = (payment: Payment) => {
    const refunded = Number(payment.refunded_amount ?? 0)
    if (refunded <= 0) return null
    const isFull = refunded >= Number(payment.amount)
    return (
      <Text size="xs" c="dimmed">
        {t(isFull ? 'payments.list.refundedFullLabel' : 'payments.list.refundedPartialLabel', {
          amount: formatMoney(payment.refunded_amount, payment.currency),
          total: formatMoney(payment.amount, payment.currency),
        })}
      </Text>
    )
  }

  // fullWidth: true внутри мобильного Drawer с фильтрами (вертикальный Stack,
  // где каждое поле должно занимать всю ширину) — false в десктопной toolbar
  // Group, где ограничения maw держат строку компактной.
  const renderFilterFields = (fullWidth: boolean) => (
    <>
      <Select
        placeholder={t('payments.list.typeFilterPlaceholder')}
        clearable
        data={typeOptions}
        value={paymentType}
        onChange={(value) => {
          setPaymentType(value)
          setPage(1)
        }}
        maw={fullWidth ? undefined : 220}
      />
      <Select
        placeholder={t('payments.list.statusFilterPlaceholder')}
        clearable
        data={statusOptions}
        value={status}
        onChange={(value) => {
          setStatus(value)
          setPage(1)
        }}
        maw={fullWidth ? undefined : 220}
      />
      <TextInput
        placeholder={t('payments.list.bookingNumberPlaceholder')}
        value={bookingNumber}
        onChange={(event) => {
          setBookingNumber(event.currentTarget.value)
          setPage(1)
        }}
        maw={fullWidth ? undefined : 180}
      />
      <DatePickerInput
        type="range"
        placeholder={t('payments.list.dateRangePlaceholder')}
        valueFormat="DD.MM.YYYY"
        value={dateRange}
        onChange={(value) => {
          setDateRange(value as [string | null, string | null])
          setPage(1)
        }}
        clearable
        maw={fullWidth ? undefined : 260}
      />
    </>
  )

  return (
    <Stack gap="md">
      <Title order={2}>{t('nav.payments')}</Title>

      <Tabs value={activeTab} onChange={setActiveTab}>
        <Tabs.List
          ref={tabsListRef}
          style={{
            position: 'sticky',
            top: 'var(--app-shell-header-height)',
            zIndex: 11,
            backgroundColor: 'var(--mantine-color-body)',
          }}
        >
          <Tabs.Tab value="payments">{t('payments.tabs.payments')}</Tabs.Tab>
          <Tabs.Tab value="balance">{t('payments.tabs.balance')}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="payments" pt="md">
          <Box
            ref={toolbarRef}
            style={{
              position: 'sticky',
              top: `calc(var(--app-shell-header-height) + ${tabsListHeight}px)`,
              zIndex: 10,
              backgroundColor: 'var(--mantine-color-body)',
              borderBottom: '1px solid var(--mantine-color-default-border)',
            }}
          >
            <Stack gap="sm" pb="sm">
              {/* Фильтры (десктоп) / иконка фильтра (мобильный) слева, экспорт
                  CSV прижат к правому краю через marginLeft: auto — именно это
                  (а не justify="space-between") держит его выровненным вправо
                  даже в случае bookingIdFilter ниже, где это единственный
                  видимый элемент в этой строке. */}
              <Group wrap="wrap" gap="sm">
                <ActionIcon
                  variant="default"
                  size="lg"
                  hiddenFrom="sm"
                  onClick={openFilters}
                  aria-label={t('payments.list.filtersButton')}
                >
                  <IconFilter size={16} />
                </ActionIcon>
                {bookingIdFilter == null && <Group visibleFrom="sm">{renderFilterFields(false)}</Group>}
                <Button
                  variant="default"
                  leftSection={<IconDownload size={16} />}
                  onClick={handleExport}
                  disabled={blockedForSuperuser}
                  style={{ marginLeft: 'auto' }}
                >
                  {t('payments.list.exportButton')}
                </Button>
              </Group>

              {bookingIdFilter != null && (
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    {t('payments.list.filteredByBookingLabel', { id: bookingIdFilter })}
                  </Text>
                  <Button variant="subtle" size="compact-sm" onClick={clearBookingIdFilter}>
                    {t('payments.list.clearBookingFilterButton')}
                  </Button>
                </Group>
              )}
            </Stack>
          </Box>

          <Drawer
            opened={filtersOpened}
            onClose={closeFilters}
            position="right"
            title={t('payments.list.filtersButton')}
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
                <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

            {/* Десктоп/планшет: grid-"таблица" с прилипающей строкой заголовка */}
            <Box visibleFrom="sm">
              <Box
                style={{
                  ...stickyListHeaderStyle(tabsListHeight + toolbarHeight),
                  display: 'grid',
                  gridTemplateColumns: gridColumns,
                }}
              >
                <Text fw={600} size="sm">
                  {t('payments.list.columnType')}
                </Text>
                <Text fw={600} size="sm">
                  {t('payments.list.columnPayer')}
                </Text>
                <Text fw={600} size="sm">
                  {t('payments.list.columnAmount')}
                </Text>
                <Text fw={600} size="sm">
                  {t('payments.list.columnStatus')}
                </Text>
                <Text fw={600} size="sm">
                  {t('payments.list.columnDates')}
                </Text>
                <div />
              </Box>
              {data?.results.map((payment) => (
                <Box
                  key={payment.id}
                  className="list-grid-row"
                  style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
                >
                  <div>
                    <Text size="sm">{t(`payments.type.${payment.payment_type}`)}</Text>
                    {payment.booking_number && (
                      <Text size="xs" c="dimmed">
                        {t('payments.list.bookingLabel', { number: payment.booking_number })}
                      </Text>
                    )}
                  </div>
                  <Text size="sm">{payment.customer_name || payment.user}</Text>
                  <div>
                    <Text size="sm">{formatMoney(payment.amount, payment.currency)}</Text>
                    {Number(payment.commission ?? 0) > 0 && (
                      <Text size="xs" c="dimmed">
                        {t('payments.list.commissionLabel', {
                          amount: formatMoney(payment.commission, payment.currency),
                        })}
                      </Text>
                    )}
                    {renderRefundInfo(payment)}
                  </div>
                  <Badge
                    color={STATUS_COLORS[payment.status ?? ''] ?? 'gray'}
                    variant="light"
                    style={{ justifySelf: 'start' }}
                  >
                    {t(`payments.status.${payment.status}`)}
                  </Badge>
                  <div>
                    <Text size="xs" c="dimmed">
                      {t('payments.list.createdLabel', {
                        date: formatDateTimeRu(payment.created_at),
                      })}
                    </Text>
                    {payment.paid_at && (
                      <Text size="xs" c="dimmed">
                        {t('payments.list.paidLabel', { date: formatDateTimeRu(payment.paid_at) })}
                      </Text>
                    )}
                  </div>
                  {renderActions(payment)}
                </Box>
              ))}
            </Box>

            {/* Мобильный: список карточек вместо тесной/скроллящейся таблицы */}
            <Stack gap="xs" hiddenFrom="sm">
              {data?.results.map((payment) => (
                <Card key={payment.id} withBorder padding="sm">
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <div>
                      <Text fw={500} size="sm">
                        {t(`payments.type.${payment.payment_type}`)}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {payment.customer_name || payment.user}
                      </Text>
                      {payment.booking_number && (
                        <Text size="xs" c="dimmed">
                          {t('payments.list.bookingLabel', { number: payment.booking_number })}
                        </Text>
                      )}
                      <Text size="xs" c="dimmed">
                        {formatMoney(payment.amount, payment.currency)} ·{' '}
                        {formatDateTimeRu(payment.created_at)}
                      </Text>
                      {renderRefundInfo(payment)}
                    </div>
                    <Badge color={STATUS_COLORS[payment.status ?? ''] ?? 'gray'} variant="light">
                      {t(`payments.status.${payment.status}`)}
                    </Badge>
                  </Group>
                  <Group justify="flex-end" mt="xs">
                    {renderActions(payment)}
                  </Group>
                </Card>
              ))}
            </Stack>

            {isError && (
              <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />
            )}

            {!isError && !isLoading && data?.results.length === 0 && (
              <Text c="dimmed" ta="center" mt="md">
                {t('payments.list.empty')}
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
        </Tabs.Panel>

        <Tabs.Panel value="balance" pt="md">
          <BalanceTransactionsTab
            stickyTop={tabsListHeight}
            blockedForSuperuser={blockedForSuperuser}
            queriesEnabled={queriesEnabled}
          />
        </Tabs.Panel>
      </Tabs>

      {refundModalPayment && (
        <RefundPaymentModal
          opened
          onClose={() => setRefundModalPayment(null)}
          paymentId={refundModalPayment.id}
          totalAmount={refundModalPayment.amount}
          refundedAmount={refundModalPayment.refunded_amount}
          currency={refundModalPayment.currency}
        />
      )}
    </Stack>
  )
}
