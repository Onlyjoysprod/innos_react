import { ActionIcon, Badge, Button, Divider, Group, Loader, Stack, Text } from '@mantine/core'
import { useV1RatePlansRetrieve } from '@innos/api'
import { IconPencil } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { bookingQueryKey, useBooking } from './api'
import { BookingServicesModal } from './BookingServicesModal'
import { CancelBookingModal } from './CancelBookingModal'
import { ConfirmBookingModal } from './ConfirmBookingModal'
import { EditDatesModal } from './EditDatesModal'
import { EditTotalPriceModal } from './EditTotalPriceModal'
import { GuestsModal } from './GuestsModal'
import { RecordPaymentModal } from './RecordPaymentModal'
import { getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { formatDateRu, formatDateTimeRu, daysBetween } from '../../shared/utils/date'

interface BookingDetailsPopoverProps {
  bookingId: number
  opened: boolean
  // The parent Popover normally closes on outside click; nested Modals
  // (payment/dates/guests/services/cancel/confirm) portal outside the
  // Popover's own DOM subtree, so a click inside one of them would otherwise
  // be seen as "outside" and close the whole thing out from under the user.
  // This reports whether any of those Modals is currently open so the parent
  // can suspend closeOnClickOutside for as long as one is.
  onModalStateChange?: (anyModalOpen: boolean) => void
}

// awaiting_payment is deliberately excluded from both — the backend now hard-
// blocks confirm()/cancel() while a booking is awaiting_payment (that status
// is only ever left by the system: a successful/failed provider webhook or
// the unpaid-timeout auto-cancel), so the owner has no manual action here.
const CONFIRMABLE_STATUSES = new Set(['pending'])
const CANCELABLE_STATUSES = new Set(['pending', 'confirmed'])

export function BookingDetailsPopover({ bookingId, opened, onModalStateChange }: BookingDetailsPopoverProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data: booking, isLoading } = useBooking(bookingId, { query: { enabled: opened } })
  const [paymentModalOpened, setPaymentModalOpened] = useState(false)
  const [datesModalOpened, setDatesModalOpened] = useState(false)
  const [guestsModalOpened, setGuestsModalOpened] = useState(false)
  const [servicesModalOpened, setServicesModalOpened] = useState(false)
  const [cancelModalOpened, setCancelModalOpened] = useState(false)
  const [confirmModalOpened, setConfirmModalOpened] = useState(false)
  const [totalPriceModalOpened, setTotalPriceModalOpened] = useState(false)
  const refetchBooking = () => queryClient.invalidateQueries({ queryKey: bookingQueryKey(bookingId) })

  useEffect(() => {
    onModalStateChange?.(
      paymentModalOpened ||
        datesModalOpened ||
        guestsModalOpened ||
        servicesModalOpened ||
        cancelModalOpened ||
        confirmModalOpened ||
        totalPriceModalOpened,
    )
  }, [
    paymentModalOpened,
    datesModalOpened,
    guestsModalOpened,
    servicesModalOpened,
    cancelModalOpened,
    confirmModalOpened,
    totalPriceModalOpened,
    onModalStateChange,
  ])

  const { data: ratePlan } = useV1RatePlansRetrieve(booking?.rate_plan ?? 0, {
    query: { enabled: opened && booking?.rate_plan != null },
  })

  if (isLoading || !booking) {
    return (
      <Group justify="center" p="md" miw={260}>
        <Loader size="sm" />
      </Group>
    )
  }

  const mainGuest = booking.main_guest ?? booking.booking_guests[0]?.guest_data
  const adultsCount = booking.booking_guests.filter((bg) => bg.child_age == null).length
  const childrenCount = booking.booking_guests.length - adultsCount
  const nights = daysBetween(booking.check_in, booking.check_out)
  const checkInTime = booking.unit_data.hotel?.check_in_time.slice(0, 5)
  const checkOutTime = booking.unit_data.hotel?.check_out_time.slice(0, 5)

  const statusColor = getBookingStatusColorName(booking.status, booking.amount_due)
  const statusLabel =
    booking.status === 'confirmed'
      ? t(Number(booking.amount_due) > 0 ? 'bookings.status.confirmedBalanceDue' : 'bookings.status.confirmedPaid')
      : t(`bookings.status.${booking.status}`)

  // Mirrors bookings/services.py assert_booking_editable — channel-sourced
  // bookings are owned by the sales channel (status/content only changes via
  // its webhooks), and awaiting_payment ones are mid-flight on an already-
  // launched payment; both reject add_guest/remove_guest/add_service/
  // remove_service/perform_update server-side, so their edit affordances
  // are hidden here rather than shown and left to 400. Cancel is exempt —
  // it has its own channel-specific behavior, see CancelBookingModal.
  const canEdit = booking.source !== 'channel' && booking.status !== 'awaiting_payment'
  const canConfirm = CONFIRMABLE_STATUSES.has(booking.status ?? '') && booking.source !== 'channel'
  const canCancel = CANCELABLE_STATUSES.has(booking.status ?? '')
  // Available for ANY confirmed booking with a balance left, not just manual
  // ones — depending on the rate plan's guarantee settings, a widget booking
  // can go through with no payment at all or with only a deposit paid, and
  // the rest of the balance is always settled directly between the owner and
  // the guest off-platform, so the owner enters that amount themselves.
  const canRecordPayment = booking.status === 'confirmed' && Number(booking.amount_due) > 0

  // Registered guest count vs the declared guests_count — a mismatch (either
  // direction) means the composition needs a look, independent of the
  // backend's own guest_registration_status (which only ever flags
  // under-filled/undocumented guests, not a headcount the owner has since
  // declared lower than what's actually registered).
  const registeredGuestsCount = booking.booking_guests.length
  const guestsNeedReconciliation =
    registeredGuestsCount !== (booking.guests_count ?? registeredGuestsCount) ||
    Boolean(booking.guest_registration_status && !booking.guest_registration_status.ready_for_registration)

  return (
    <Stack gap={6} miw={280} maw={340}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} truncate>
          {mainGuest?.full_name ?? t('bookings.details.noGuest')}
        </Text>
        <Badge color={statusColor} size="sm">
          {statusLabel}
        </Badge>
      </Group>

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
          {booking.status !== 'completed' && booking.status !== 'canceled' && canEdit && (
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

      {guestsNeedReconciliation && (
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
              <Text size="xs">{service.price_at_booking}</Text>
            </Group>
          ))}
        </Stack>
      )}
      {canEdit && (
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
        {booking.status !== 'completed' && booking.status !== 'canceled' && canEdit && (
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
          {booking.total_price}
        </Text>
      </Group>
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.paidLabel')}</Text>
        <Text size="sm">{booking.paid_amount}</Text>
      </Group>
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.dueLabel')}</Text>
        <Text size="sm">{booking.amount_due}</Text>
      </Group>
      {Number(booking.manual_refunded_amount) > 0 && (
        <Group justify="space-between">
          <Text size="sm">{t('bookings.details.manualRefundedLabel')}</Text>
          <Text size="sm">{booking.manual_refunded_amount}</Text>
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
              {booking.guarantee_notice.amount}
            </Text>
          </Group>
          <Text size="xs" c="dimmed">
            {t('bookings.details.depositHint')}
          </Text>
          <Divider />
        </>
      )}

      {booking.comment && (
        <>
          {!booking.guarantee_notice?.required && <Divider />}
          <Text size="xs" fw={500}>
            {t('bookings.form.commentLabel')}
          </Text>
          <Text size="xs" c="dimmed">
            {booking.comment}
          </Text>
        </>
      )}

      {booking.status === 'awaiting_payment' && (
        <Text size="xs" c="dimmed" fs="italic">
          {t('bookings.details.awaitingPaymentHint')}
        </Text>
      )}

      {(canConfirm || canCancel || canRecordPayment) && (
        <>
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
            {canConfirm && (
              <Button size="xs" variant="light" color="green" onClick={() => setConfirmModalOpened(true)}>
                {t('bookings.confirmButton')}
              </Button>
            )}
          </Group>
        </>
      )}

      <RecordPaymentModal
        opened={paymentModalOpened}
        onClose={() => setPaymentModalOpened(false)}
        bookingId={bookingId}
        amountDue={booking.amount_due}
      />
      <EditDatesModal
        opened={datesModalOpened}
        onClose={() => setDatesModalOpened(false)}
        bookingId={bookingId}
        checkIn={booking.check_in}
        checkOut={booking.check_out}
        currentTotalPrice={booking.total_price}
      />
      <EditTotalPriceModal
        opened={totalPriceModalOpened}
        onClose={() => setTotalPriceModalOpened(false)}
        bookingId={bookingId}
        currentTotalPrice={booking.total_price}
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
        source={booking.source}
        cancellationRequestedAt={booking.cancellation_requested_at}
      />
      <ConfirmBookingModal
        opened={confirmModalOpened}
        onClose={() => setConfirmModalOpened(false)}
        bookingId={bookingId}
        depositAmount={booking.guarantee_notice?.required ? booking.guarantee_notice.amount : undefined}
      />
    </Stack>
  )
}
