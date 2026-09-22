import { ActionIcon, Badge, Button, Divider, Group, Loader, Menu, Stack, Switch, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1RatePlansRetrieve, useV1UsersMeRetrieve } from '@innos/api'
import { IconPencil, IconReceiptRefund } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import {
  bookingQueryKey,
  useBooking,
  useCheckIn,
  useCheckOut,
  useSendGuestEmail,
  useUndoCheckIn,
  useUpdateAutoSendGuestEmails,
} from './api'
import { BookingServicesModal } from './BookingServicesModal'
import { CancelBookingModal } from './CancelBookingModal'
import { ConfirmBookingModal } from './ConfirmBookingModal'
import { EditCheckinOptionsModal } from './EditCheckinOptionsModal'
import { EditCommentModal } from './EditCommentModal'
import { EditDatesModal } from './EditDatesModal'
import { EditTotalPriceModal } from './EditTotalPriceModal'
import { GuestsModal } from './GuestsModal'
import { RecordPaymentModal } from './RecordPaymentModal'
import { RecordRefundModal } from './RecordRefundModal'
import { getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { formatMoney } from '../../shared/utils/currency'
import { formatDateRu, formatDateTimeRu, daysBetween } from '../../shared/utils/date'

interface BookingDetailsPopoverProps {
  bookingId: number
  opened: boolean
  // Родительский Popover обычно закрывается по клику снаружи; вложенные
  // Modal (payment/dates/guests/services/cancel/confirm) портал'ятся за
  // пределы собственного DOM-поддерева Popover, поэтому клик внутри одного
  // из них иначе воспринимался бы как "снаружи" и закрывал бы всё целиком
  // прямо из-под пользователя. Это сообщает, открыт ли сейчас хоть один из
  // этих Modal, чтобы родитель мог приостановить closeOnClickOutside, пока
  // это так.
  onModalStateChange?: (anyModalOpen: boolean) => void
  // Устанавливается BookingBlock сразу после жеста drag-resize на шахматке —
  // открывает EditDatesModal сразу с этим предустановленным диапазоном
  // вместо сохранённого у брони, так что drag превращается в "предложить
  // новый диапазон", а не мгновенный PATCH (почему — см. BookingBlock.tsx:
  // частичный PATCH только с {check_in} или только с {check_out} полностью
  // пропускает собственную валидацию пересечений/конфликтов на backend —
  // отправка обеих дат вместе, как уже делает эта модалка, обходит это
  // независимо от фикса на backend).
  initialDatesRangeOverride?: [string, string] | null
  onDatesRangeOverrideConsumed?: () => void
  // Устанавливается BookingDetailsOverlay на мобильном, где это рендерится
  // внутри Modal на всю ширину вместо Popover.Dropdown фиксированной ширины —
  // miw/maw ниже существуют только чтобы разумно задать размер в случае
  // popover.
  fullWidth?: boolean
}

// awaiting_payment намеренно исключён из обоих — backend теперь жёстко
// блокирует confirm()/cancel(), пока бронь в awaiting_payment (этот статус
// всегда покидается только системой: успешным/неудачным webhook провайдера
// или авто-отменой по таймауту неоплаты), поэтому владельцу тут нечего
// делать вручную.
const CONFIRMABLE_STATUSES = new Set(['pending'])
const CANCELABLE_STATUSES = new Set(['pending', 'confirmed'])

export function BookingDetailsPopover({
  bookingId,
  opened,
  onModalStateChange,
  initialDatesRangeOverride,
  onDatesRangeOverrideConsumed,
  fullWidth,
}: BookingDetailsPopoverProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data: me } = useV1UsersMeRetrieve()
  // Настоящий флаг суперпользователя, а не "сейчас под видом владельца" —
  // отражает bookings/services.py assert_booking_not_completed_for_owner,
  // который освобождает суперпользователя от лока завершённой брони вне
  // зависимости от X-Act-As-User.
  const isSuperuser = Boolean(me?.is_superuser)
  const { data: booking, isLoading } = useBooking(bookingId, { query: { enabled: opened } })
  const [paymentModalOpened, setPaymentModalOpened] = useState(false)
  const [refundModalOpened, setRefundModalOpened] = useState(false)
  const [datesModalOpened, setDatesModalOpened] = useState(false)
  // Захватывается локально (а не читается напрямую из prop), чтобы очистка
  // prop сразу после его использования — см. эффект ниже — не могла
  // состязаться с ещё выполняющимся рендером, который вот-вот передаст это в
  // EditDatesModal.
  const [presetDatesRange, setPresetDatesRange] = useState<[string, string] | null>(null)
  const [guestsModalOpened, setGuestsModalOpened] = useState(false)
  const [servicesModalOpened, setServicesModalOpened] = useState(false)
  const [cancelModalOpened, setCancelModalOpened] = useState(false)
  const [confirmModalOpened, setConfirmModalOpened] = useState(false)
  const [totalPriceModalOpened, setTotalPriceModalOpened] = useState(false)
  const [checkinOptionsModalOpened, setCheckinOptionsModalOpened] = useState(false)
  const [commentModalOpened, setCommentModalOpened] = useState(false)
  const refetchBooking = () => queryClient.invalidateQueries({ queryKey: bookingQueryKey(bookingId) })
  const checkInMutation = useCheckIn(bookingId)
  const checkOutMutation = useCheckOut(bookingId)
  const undoCheckInMutation = useUndoCheckIn(bookingId)
  const autoSendGuestEmailsMutation = useUpdateAutoSendGuestEmails(bookingId)
  const sendGuestEmailMutation = useSendGuestEmail(bookingId)

  useEffect(() => {
    onModalStateChange?.(
      paymentModalOpened ||
        refundModalOpened ||
        datesModalOpened ||
        guestsModalOpened ||
        servicesModalOpened ||
        cancelModalOpened ||
        confirmModalOpened ||
        totalPriceModalOpened ||
        checkinOptionsModalOpened ||
        commentModalOpened,
    )
  }, [
    paymentModalOpened,
    refundModalOpened,
    datesModalOpened,
    guestsModalOpened,
    servicesModalOpened,
    cancelModalOpened,
    confirmModalOpened,
    totalPriceModalOpened,
    checkinOptionsModalOpened,
    commentModalOpened,
    onModalStateChange,
  ])

  const { data: ratePlan } = useV1RatePlansRetrieve(booking?.rate_plan ?? 0, {
    query: { enabled: opened && booking?.rate_plan != null },
  })

  useSyncEffect([initialDatesRangeOverride, opened], () => {
    if (initialDatesRangeOverride && opened) {
      setPresetDatesRange(initialDatesRangeOverride)
      setDatesModalOpened(true)
    }
  })

  // Уведомление родителя оставлено в настоящем эффекте (а не в render-time
  // синхронизации выше) — вызов колбэка родителя, завязанного на setState, во
  // время рендера этого компонента — это тот самый антипаттерн "обновление
  // компонента во время рендера другого компонента", о котором предупреждает
  // React.
  useEffect(() => {
    if (initialDatesRangeOverride && opened) {
      onDatesRangeOverrideConsumed?.()
    }
  }, [initialDatesRangeOverride, opened, onDatesRangeOverrideConsumed])

  if (isLoading || !booking) {
    return (
      <Group justify="center" p="md" miw={fullWidth ? undefined : 260}>
        <Loader size="sm" />
      </Group>
    )
  }

  const mainGuest = booking.main_guest ?? booking.booking_guests[0]?.guest_data
  // Столько же взрослых/детей, сколько показывает GuestsModal (adultSlotCount
  // там же) — считать взрослых напрямую по booking_guests.length неверно,
  // когда часть гостей ещё не заведена: guests_count — это общее число гостей
  // брони независимо от того, сколько из них уже заполнено именными
  // анкетами, а детей мы можем узнать только по уже заведённым записям
  // (child_age проставляется только у реальной BookingGuest-строки).
  const registeredAdultsCount = booking.booking_guests.filter((bg) => bg.child_age == null).length
  const childrenCount = booking.booking_guests.length - registeredAdultsCount
  const totalGuestsCount = booking.guests_count ?? booking.booking_guests.length
  const adultsCount = Math.max(totalGuestsCount - childrenCount, registeredAdultsCount)
  const nights = daysBetween(booking.check_in, booking.check_out)
  const checkInTime = booking.unit_data.hotel?.check_in_time?.slice(0, 5)
  const checkOutTime = booking.unit_data.hotel?.check_out_time?.slice(0, 5)

  const statusColor = getBookingStatusColorName(booking.status, booking.amount_due)
  const statusLabel =
    booking.status === 'confirmed'
      ? t(Number(booking.amount_due) > 0 ? 'bookings.status.confirmedBalanceDue' : 'bookings.status.confirmedPaid')
      : t(`bookings.status.${booking.status}`)

  // Отражает bookings/services.py assert_booking_editable — брони с
  // source=channel принадлежат каналу продаж (статус/содержимое меняются
  // только через его webhooks), а awaiting_payment — в процессе уже
  // запущенного платежа; оба случая отклоняют
  // add_guest/remove_guest/add_service/remove_service/perform_update на
  // стороне сервера, поэтому соответствующие элементы редактирования здесь
  // скрыты, а не показаны с расчётом на 400. Cancel — исключение, у него
  // своё специфичное для канала поведение, см. CancelBookingModal.
  const canEdit = booking.source !== 'channel' && booking.status !== 'awaiting_payment'
  // То же самое, что и гейт карандаша дат, плюс тарифный план — от него
  // считаются сборы за ранний/поздний заезд (bookings/serializers.py
  // полностью отклоняет запрос без него), поэтому для обычной ручной брони
  // переключать нечего.
  const canEditCheckinOptions =
    canEdit &&
    (isSuperuser || booking.status !== 'completed') &&
    booking.status !== 'canceled' &&
    booking.rate_plan != null
  const canConfirm = CONFIRMABLE_STATUSES.has(booking.status ?? '') && booking.source !== 'channel'
  const canCancel = CANCELABLE_STATUSES.has(booking.status ?? '')
  // Доступно для ЛЮБОЙ подтверждённой брони с оставшимся балансом, а не
  // только для ручных — в зависимости от настроек гарантии тарифного плана
  // виджетовая бронь может пройти вообще без оплаты или только с оплаченным
  // депозитом, а остаток баланса всегда улаживается напрямую между владельцем
  // и гостем вне платформы, поэтому владелец вводит эту сумму сам.
  const canRecordPayment = booking.status === 'confirmed' && Number(booking.amount_due) > 0
  // Чистая бухгалтерия (bookings/services.py record_manual_refund не
  // завязан на booking.status — используется независимо от того, отменена
  // бронь или нет), поэтому здесь нужен только canEdit плюс что-то реально
  // подлежащее возврату.
  const canRefund = canEdit && Number(booking.paid_amount) > 0

  // Ручной check-in/check-out — cron/Celery в конечном итоге сам
  // авто-выселит подтверждённые брони, это ручной override со стойки
  // регистрации. check_in/check_out/undo_check_in теперь все валидируют даты
  // на сервере (не раньше дня check-in/check-out, по собственному часовому
  // поясу отеля/юнита) — клиентского гейта по дате здесь больше нет, об этом
  // заботится сообщение об отклонении с сервера. Свободно переключается
  // только Заселён ↔ Не заселён (check_in/undo_check_in, через меню
  // checkinStatus ниже) — Выехал одностороннее (check_out ещё и завершает
  // бронь), поэтому остаётся обычной кнопкой, а не третьим пунктом меню.
  const isCheckedIn = Boolean(booking.actual_check_in_at)
  const isCheckedOut = Boolean(booking.actual_check_out_at)
  const canCheckOut = isCheckedIn && !isCheckedOut
  const checkinStatusMutationPending = checkInMutation.isPending || undoCheckInMutation.isPending
  const checkinStatus = isCheckedOut
    ? { label: t('bookings.checkinStatus.checkedOut'), color: 'teal' }
    : isCheckedIn
      ? { label: t('bookings.checkinStatus.checkedIn'), color: 'blue' }
      : { label: t('bookings.checkinStatus.notCheckedIn'), color: 'gray' }

  const handleCheckIn = async () => {
    try {
      await checkInMutation.mutateAsync()
      notifications.show({ color: 'green', message: t('bookings.checkInSuccessMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleUndoCheckIn = async () => {
    try {
      await undoCheckInMutation.mutateAsync()
      notifications.show({ color: 'blue', message: t('bookings.undoCheckInSuccessMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleCheckOut = async () => {
    try {
      await checkOutMutation.mutateAsync()
      notifications.show({ color: 'green', message: t('bookings.checkOutSuccessMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleToggleAutoSendGuestEmails = async (checked: boolean) => {
    try {
      await autoSendGuestEmailsMutation.mutateAsync(checked)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleSendGuestEmail = async () => {
    try {
      await sendGuestEmailMutation.mutateAsync()
      notifications.show({ color: 'green', message: t('bookings.sendGuestEmailSuccessMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Stack gap={6} miw={fullWidth ? undefined : 280} maw={fullWidth ? undefined : 340} w={fullWidth ? '100%' : undefined}>
      {fullWidth ? (
        <Stack gap={4}>
          <Text fw={600} truncate>
            {mainGuest?.full_name ?? t('bookings.details.noGuest')}
          </Text>
          <Badge color={statusColor} size="sm" style={{ alignSelf: 'flex-start' }}>
            {statusLabel}
          </Badge>
        </Stack>
      ) : (
        <Group justify="space-between" wrap="nowrap">
          <Text fw={600} truncate>
            {mainGuest?.full_name ?? t('bookings.details.noGuest')}
          </Text>
          <Badge color={statusColor} size="sm">
            {statusLabel}
          </Badge>
        </Group>
      )}

      <Text size="xs" c="dimmed">
        {t('bookings.details.numberLabel')}: {booking.booking_number}
      </Text>

      {booking.status !== 'canceled' && booking.cancellation_requested_at && (
        <Text size="xs" c="orange">
          {t('bookings.details.cancellationRequestedLabel', {
            date: formatDateTimeRu(booking.cancellation_requested_at),
          })}
        </Text>
      )}

      {booking.status === 'canceled' && booking.cancellation_reason && (
        <Text size="xs" c="dimmed">
          {t('bookings.details.cancellationReasonLabel')}: {t(`bookings.cancellationReason.${booking.cancellation_reason}`)}
        </Text>
      )}
      {booking.status === 'canceled' && booking.cancellation_comment && (
        <Text size="xs" c="dimmed">
          {t('bookings.details.cancellationCommentLabel')}: {booking.cancellation_comment}
        </Text>
      )}

      {mainGuest && (
        <Text size="xs" c="dimmed">
          {[mainGuest.phone, mainGuest.email].filter(Boolean).join(' · ')}
        </Text>
      )}

      <Divider />

      {booking.source === 'channel' && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Text size="sm">{t('bookings.details.sourceLabel')}</Text>
          <Badge color="grape" variant="light" size="sm" style={{ textTransform: 'none' }}>
            {booking.channel_name ?? t('bookings.sourceChannelBadge')}
          </Badge>
        </Group>
      )}

      {ratePlan && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Text size="sm">{t('bookings.details.ratePlanLabel')}</Text>
          <Text size="sm" truncate>
            {ratePlan.name}
          </Text>
        </Group>
      )}
      <Group justify="space-between" wrap="nowrap" gap={4}>
        <Text size="sm">{t('bookings.details.datesLabel')}</Text>
        <Group gap={4} wrap="nowrap">
          <Text size="sm">
            {formatDateRu(booking.check_in)}
            {checkInTime ? ` (${checkInTime})` : ''} – {formatDateRu(booking.check_out)}
            {checkOutTime ? ` (${checkOutTime})` : ''}
          </Text>
          {(isSuperuser || booking.status !== 'completed') && booking.status !== 'canceled' && canEdit && (
            <ActionIcon
              size="xs"
              variant="subtle"
              onClick={() => setDatesModalOpened(true)}
              aria-label={t('bookings.editDatesTitle')}
            >
              <IconPencil size={12} />
            </ActionIcon>
          )}
        </Group>
      </Group>
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.nightsLabel')}</Text>
        <Text size="sm">{nights}</Text>
      </Group>
      {booking.requested_early_checkin && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Text size="sm">{t('bookings.details.earlyCheckinLabel')}</Text>
          <Group gap={4} wrap="nowrap">
            <Badge size="sm" variant="light" color="grape">
              {formatMoney(booking.early_checkin_fee, booking.currency)}
              {booking.early_checkin_hours != null &&
                ` · ${t('bookings.details.hoursShort', { hours: booking.early_checkin_hours })}`}
            </Badge>
            {canEditCheckinOptions && (
              <ActionIcon
                size="xs"
                variant="subtle"
                onClick={() => setCheckinOptionsModalOpened(true)}
                aria-label={t('bookings.editCheckinOptionsTitle')}
              >
                <IconPencil size={12} />
              </ActionIcon>
            )}
          </Group>
        </Group>
      )}
      {booking.requested_late_checkout && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Text size="sm">{t('bookings.details.lateCheckoutLabel')}</Text>
          <Group gap={4} wrap="nowrap">
            <Badge size="sm" variant="light" color="grape">
              {formatMoney(booking.late_checkout_fee, booking.currency)}
              {booking.late_checkout_hours != null &&
                ` · ${t('bookings.details.hoursShort', { hours: booking.late_checkout_hours })}`}
            </Badge>
            {canEditCheckinOptions && !booking.requested_early_checkin && (
              <ActionIcon
                size="xs"
                variant="subtle"
                onClick={() => setCheckinOptionsModalOpened(true)}
                aria-label={t('bookings.editCheckinOptionsTitle')}
              >
                <IconPencil size={12} />
              </ActionIcon>
            )}
          </Group>
        </Group>
      )}
      {canEditCheckinOptions && !booking.requested_early_checkin && !booking.requested_late_checkout && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Text size="sm" c="dimmed">
            {t('bookings.details.noEarlyLateCheckin')}
          </Text>
          <ActionIcon
            size="xs"
            variant="subtle"
            onClick={() => setCheckinOptionsModalOpened(true)}
            aria-label={t('bookings.editCheckinOptionsTitle')}
          >
            <IconPencil size={12} />
          </ActionIcon>
        </Group>
      )}
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.createdAtLabel')}</Text>
        <Text size="sm">{formatDateTimeRu(booking.created_at)}</Text>
      </Group>
      {(booking.status === 'confirmed' || booking.status === 'completed') && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Text size="sm">{t('bookings.details.checkinStatusLabel')}</Text>
          <Group gap={4} wrap="nowrap">
            <Badge color={checkinStatus.color} variant="light" size="sm" style={{ textTransform: 'none' }}>
              {checkinStatus.label}
            </Badge>
            {!isCheckedOut && (
              <Menu shadow="md" width={170} position="bottom-end">
                <Menu.Target>
                  <ActionIcon size="xs" variant="subtle" aria-label={t('bookings.details.checkinStatusLabel')}>
                    <IconPencil size={12} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item disabled={!isCheckedIn || checkinStatusMutationPending} onClick={handleUndoCheckIn}>
                    {t('bookings.checkinStatus.notCheckedIn')}
                  </Menu.Item>
                  <Menu.Item disabled={isCheckedIn || checkinStatusMutationPending} onClick={handleCheckIn}>
                    {t('bookings.checkinStatus.checkedIn')}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            )}
          </Group>
        </Group>
      )}
      <Group justify="space-between" wrap="nowrap" gap={4}>
        <Text size="sm">{t('bookings.details.guestsCountLabel')}</Text>
        <Group gap={4} wrap="nowrap">
          <Text size="sm">
            {t('bookings.details.adultsShort')}: {adultsCount}
            {childrenCount > 0 ? `, ${t('bookings.details.childrenShort')}: ${childrenCount}` : ''}
          </Text>
          {canEdit && (
            <ActionIcon
              size="xs"
              variant="subtle"
              onClick={() => setGuestsModalOpened(true)}
              aria-label={t('bookings.guestData.manageButton')}
            >
              <IconPencil size={12} />
            </ActionIcon>
          )}
        </Group>
      </Group>

      {booking.guests_need_reconciliation && (
        <Badge color="yellow" variant="light" size="sm" style={{ textTransform: 'none', alignSelf: 'flex-start' }}>
          {t('bookings.guestData.notFilledBadge')}
        </Badge>
      )}

      <Divider label={t('bookings.details.servicesLabel')} labelPosition="left" />
      {booking.booking_services.length > 0 && (
        <Stack gap={2}>
          {booking.booking_services.map((service) => (
            <Group key={service.id} justify="space-between" wrap="nowrap">
              <Text size="xs" truncate>
                {service.service_name} {service.quantity && service.quantity > 1 ? `× ${service.quantity}` : ''}
              </Text>
              <Text size="xs">{formatMoney(service.price_at_booking, booking.currency)}</Text>
            </Group>
          ))}
        </Stack>
      )}
      {canEdit && (isSuperuser || booking.status !== 'completed') && (
        <Group justify="flex-end">
          <Button size="compact-xs" variant="subtle" onClick={() => setServicesModalOpened(true)}>
            {t('bookings.services.manageButton')}
          </Button>
        </Group>
      )}

      <Divider />
      <Group justify="space-between" wrap="nowrap" gap={4}>
        <Text size="xs" fw={500}>
          {t('bookings.details.amountSectionLabel')}
        </Text>
        {(isSuperuser || booking.status !== 'completed') && booking.status !== 'canceled' && canEdit && (
          <ActionIcon
            size="xs"
            variant="subtle"
            onClick={() => setTotalPriceModalOpened(true)}
            aria-label={t('bookings.editTotalPriceTitle')}
          >
            <IconPencil size={12} />
          </ActionIcon>
        )}
      </Group>

      <Group justify="space-between">
        <Text size="sm" fw={600}>
          {t('bookings.details.totalPriceLabel')}
        </Text>
        <Text size="sm" fw={600}>
          {formatMoney(booking.total_price, booking.currency)}
        </Text>
      </Group>
      <Group justify="space-between">
        <Group gap={4} wrap="nowrap">
          <Text size="sm">{t('bookings.details.paidLabel')}</Text>
          {canRefund && (
            <ActionIcon
              size="xs"
              variant="subtle"
              color="orange"
              onClick={() => setRefundModalOpened(true)}
              aria-label={t('bookings.details.refundButton')}
            >
              <IconReceiptRefund size={12} />
            </ActionIcon>
          )}
        </Group>
        <Text size="sm">
          {formatMoney(booking.paid_amount, booking.currency)}
          {Number(booking.overpaid_amount) > 0 && (
            <Text component="span" c="orange">
              {t('bookings.details.overpaidSuffix', {
                amount: formatMoney(booking.overpaid_amount, booking.currency),
              })}
            </Text>
          )}
        </Text>
      </Group>
      {Number(booking.service_fee_paid_amount) > 0 && (
        <Group justify="space-between">
          <Text size="sm">{t('bookings.details.serviceFeePaidLabel')}</Text>
          <Text size="sm">{formatMoney(booking.service_fee_paid_amount, booking.currency)}</Text>
        </Group>
      )}
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.dueLabel')}</Text>
        <Text size="sm">{formatMoney(booking.amount_due, booking.currency)}</Text>
      </Group>
      {booking.status === 'canceled' && booking.owner_settlement_amount_at_cancellation != null && (
        <Group justify="space-between">
          <Text size="sm">{t('bookings.details.ownerSettlementLabel')}</Text>
          <Text size="sm">{formatMoney(booking.owner_settlement_amount_at_cancellation, booking.currency)}</Text>
        </Group>
      )}
      {booking.status === 'canceled' &&
        booking.manual_refund_amount_at_cancellation != null &&
        Number(booking.manual_refund_amount_at_cancellation) > 0 && (
          <Group justify="space-between">
            <Text size="sm">{t('bookings.details.manualRefundedLabel')}</Text>
            <Text size="sm">
              {formatMoney(booking.manual_refund_amount_at_cancellation, booking.currency)}
            </Text>
          </Group>
        )}
      {booking.guarantee_notice?.required && (
        <>
          <Divider />
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {t('bookings.details.depositLabel')}
            </Text>
            <Text size="sm" c="dimmed">
              {formatMoney(booking.guarantee_notice.amount, booking.currency)}
            </Text>
          </Group>
          <Text size="xs" c="dimmed">
            {t('bookings.details.depositHint')}
          </Text>
          <Divider />
        </>
      )}

      {!booking.guarantee_notice?.required && <Divider />}
      <Group justify="space-between" wrap="nowrap" gap={4}>
        <Text size="xs" fw={500}>
          {t('bookings.form.commentLabel')}
        </Text>
        {canEdit && (
          <ActionIcon
            size="xs"
            variant="subtle"
            onClick={() => setCommentModalOpened(true)}
            aria-label={t('bookings.editCommentTitle')}
          >
            <IconPencil size={12} />
          </ActionIcon>
        )}
      </Group>
      <Text size="xs" c="dimmed">
        {booking.comment || t('bookings.details.noComment')}
      </Text>

      {booking.status === 'awaiting_payment' && (
        <Text size="xs" c="dimmed" fs="italic">
          {t('bookings.details.awaitingPaymentHint')}
        </Text>
      )}

      <Group justify="space-between" wrap="nowrap" gap={4}>
        <Text size="sm">{t('bookings.details.autoSendGuestEmailsLabel')}</Text>
        <Switch
          size="sm"
          checked={Boolean(booking.auto_send_guest_emails)}
          disabled={
            !canEdit ||
            autoSendGuestEmailsMutation.isPending ||
            (booking.status === 'completed' && !isSuperuser)
          }
          onChange={(e) => handleToggleAutoSendGuestEmails(e.currentTarget.checked)}
          aria-label={t('bookings.details.autoSendGuestEmailsLabel')}
        />
      </Group>

      <Divider />
      <Group justify="flex-end" gap="xs">
        {canCancel && (
          <Button size="xs" variant="light" color="red" onClick={() => setCancelModalOpened(true)}>
            {t('bookings.cancelButton')}
          </Button>
        )}
        {canRecordPayment && (
          <Button size="xs" variant="light" color="green" onClick={() => setPaymentModalOpened(true)}>
            {t('bookings.recordPaymentButton')}
          </Button>
        )}
        {canCheckOut && (
          <Button size="xs" variant="light" color="teal" onClick={handleCheckOut} loading={checkOutMutation.isPending}>
            {t('bookings.checkOutButton')}
          </Button>
        )}
        {canConfirm && (
          <Button size="xs" variant="light" color="green" onClick={() => setConfirmModalOpened(true)}>
            {t('bookings.confirmButton')}
          </Button>
        )}
        <Button
          size="xs"
          variant="light"
          onClick={handleSendGuestEmail}
          loading={sendGuestEmailMutation.isPending}
        >
          {t('bookings.sendGuestEmailButton')}
        </Button>
      </Group>

      <RecordPaymentModal
        opened={paymentModalOpened}
        onClose={() => setPaymentModalOpened(false)}
        bookingId={bookingId}
        amountDue={booking.amount_due}
        currency={booking.currency}
      />
      <RecordRefundModal
        opened={refundModalOpened}
        onClose={() => setRefundModalOpened(false)}
        bookingId={bookingId}
        paidAmount={booking.paid_amount}
        currency={booking.currency}
      />
      <EditDatesModal
        opened={datesModalOpened}
        onClose={() => {
          setDatesModalOpened(false)
          setPresetDatesRange(null)
        }}
        bookingId={bookingId}
        unitId={booking.unit}
        checkIn={booking.check_in}
        checkOut={booking.check_out}
        initialRangeOverride={presetDatesRange}
        currentTotalPrice={booking.total_price ?? '0'}
        currency={booking.currency}
        ratePlanId={booking.rate_plan ?? null}
      />
      <EditCommentModal
        opened={commentModalOpened}
        onClose={() => setCommentModalOpened(false)}
        bookingId={bookingId}
        currentComment={booking.comment ?? ''}
      />
      <EditTotalPriceModal
        opened={totalPriceModalOpened}
        onClose={() => setTotalPriceModalOpened(false)}
        bookingId={bookingId}
        currentTotalPrice={booking.total_price ?? '0'}
        currency={booking.currency}
      />
      <EditCheckinOptionsModal
        opened={checkinOptionsModalOpened}
        onClose={() => setCheckinOptionsModalOpened(false)}
        bookingId={bookingId}
        unitId={booking.unit}
        ratePlanId={booking.rate_plan ?? 0}
        checkIn={booking.check_in}
        checkOut={booking.check_out}
        currency={booking.currency}
        requestedEarlyCheckin={Boolean(booking.requested_early_checkin)}
        earlyCheckinHours={booking.early_checkin_hours ?? null}
        requestedLateCheckout={Boolean(booking.requested_late_checkout)}
        lateCheckoutHours={booking.late_checkout_hours ?? null}
      />
      <GuestsModal
        opened={guestsModalOpened}
        onClose={() => setGuestsModalOpened(false)}
        booking={booking}
        onSaved={refetchBooking}
      />
      <BookingServicesModal
        opened={servicesModalOpened}
        onClose={() => {
          setServicesModalOpened(false)
          refetchBooking()
        }}
        booking={booking}
      />
      <CancelBookingModal
        opened={cancelModalOpened}
        onClose={() => setCancelModalOpened(false)}
        bookingId={bookingId}
        bookingNumber={booking.booking_number}
        currency={booking.currency}
        source={booking.source}
        cancellationRequestedAt={booking.cancellation_requested_at}
      />
      <ConfirmBookingModal
        opened={confirmModalOpened}
        onClose={() => setConfirmModalOpened(false)}
        bookingId={bookingId}
        depositAmount={booking.guarantee_notice?.required ? booking.guarantee_notice.amount : undefined}
        currency={booking.currency}
      />
    </Stack>
  )
}
