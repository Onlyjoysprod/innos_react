import { ActionIcon, Badge, Button, Divider, Group, Loader, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconPencil } from '@tabler/icons-react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { bookingQueryKey, useBooking, useCancelBooking, useConfirmBooking } from './api'
import { EditDatesModal } from './EditDatesModal'
import { FillGuestDataModal } from './FillGuestDataModal'
import { RecordPaymentModal } from './RecordPaymentModal'
import { extractErrorMessage } from '../../shared/api/error'
import { getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { formatDateRu, daysBetween } from '../../shared/utils/date'

interface BookingDetailsPopoverProps {
  bookingId: number
  opened: boolean
}

// awaiting_payment is deliberately excluded from both — the backend now hard-
// blocks confirm()/cancel() while a booking is awaiting_payment (that status
// is only ever left by the system: a successful/failed provider webhook or
// the unpaid-timeout auto-cancel), so the owner has no manual action here.
const CONFIRMABLE_STATUSES = new Set(['pending'])
const CANCELABLE_STATUSES = new Set(['pending', 'confirmed'])

export function BookingDetailsPopover({ bookingId, opened }: BookingDetailsPopoverProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data: booking, isLoading } = useBooking(bookingId, { query: { enabled: opened } })
  const confirmMutation = useConfirmBooking(bookingId)
  const cancelMutation = useCancelBooking(bookingId)
  const [paymentModalOpened, setPaymentModalOpened] = useState(false)
  const [datesModalOpened, setDatesModalOpened] = useState(false)
  const [guestDataModalOpened, setGuestDataModalOpened] = useState(false)
  const refetchBooking = () => queryClient.invalidateQueries({ queryKey: bookingQueryKey(bookingId) })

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

  const canConfirm = CONFIRMABLE_STATUSES.has(booking.status ?? '')
  const canCancel = CANCELABLE_STATUSES.has(booking.status ?? '')
  // Manual bookings only: money for those changes hands directly between
  // guest and owner, outside the platform, so there's no payment-provider
  // webhook to flip the status automatically — the owner has to say so
  // themselves. Non-manual bookings (widget/owner-panel bookings paid via
  // the platform) get their paid/due state from the provider's response,
  // never from this button.
  const canRecordPayment = Boolean(booking.is_manual) && booking.status === 'confirmed' && Number(booking.amount_due) > 0

  const handleConfirm = () => {
    modals.openConfirmModal({
      title: t('bookings.confirmActionTitle'),
      labels: { confirm: t('bookings.confirmButton'), cancel: t('common.cancel') },
      onConfirm: async () => {
        try {
          await confirmMutation.mutateAsync()
          notifications.show({ color: 'green', message: t('bookings.confirmSuccessMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const handleCancel = () => {
    modals.openConfirmModal({
      title: t('bookings.cancelActionTitle'),
      children: <Text size="sm">{t('bookings.cancelActionBody')}</Text>,
      labels: { confirm: t('bookings.cancelButton'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await cancelMutation.mutateAsync()
          notifications.show({ color: 'green', message: t('bookings.cancelSuccessMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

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

      {booking.status === 'canceled' && booking.cancellation_reason && (
        <Text size="xs" c="dimmed">
          {t('bookings.details.cancellationReasonLabel')}: {t(`bookings.cancellationReason.${booking.cancellation_reason}`)}
        </Text>
      )}

      {mainGuest && (
        <Text size="xs" c="dimmed">
          {[mainGuest.phone, mainGuest.email].filter(Boolean).join(' · ')}
        </Text>
      )}

      <Divider />

      <Group justify="space-between" wrap="nowrap" gap={4}>
        <Text size="sm">{t('bookings.details.datesLabel')}</Text>
        <Group gap={4} wrap="nowrap">
          <Text size="sm">
            {formatDateRu(booking.check_in)}
            {checkInTime ? ` (${checkInTime})` : ''} – {formatDateRu(booking.check_out)}
            {checkOutTime ? ` (${checkOutTime})` : ''}
          </Text>
          {booking.status !== 'completed' && booking.status !== 'canceled' && (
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
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.guestsCountLabel')}</Text>
        <Text size="sm">
          {t('bookings.details.adultsShort')}: {adultsCount}
          {childrenCount > 0 ? `, ${t('bookings.details.childrenShort')}: ${childrenCount}` : ''}
        </Text>
      </Group>

      {booking.guest_registration_status && !booking.guest_registration_status.ready_for_registration && (
        <Group justify="space-between" wrap="nowrap" gap={4}>
          <Badge color="yellow" variant="light" size="sm" style={{ textTransform: 'none' }}>
            {t('bookings.guestData.notFilledBadge')}
          </Badge>
          <Button size="compact-xs" variant="subtle" onClick={() => setGuestDataModalOpened(true)}>
            {t('bookings.guestData.fillButton')}
          </Button>
        </Group>
      )}

      {booking.booking_services.length > 0 && (
        <>
          <Divider label={t('bookings.details.servicesLabel')} labelPosition="left" />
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
        </>
      )}

      <Divider />

      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.totalPriceLabel')}</Text>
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

      {booking.comment && (
        <>
          <Divider />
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
              <Button size="xs" variant="light" color="red" onClick={handleCancel} loading={cancelMutation.isPending}>
                {t('bookings.cancelButton')}
              </Button>
            )}
            {canRecordPayment && (
              <Button size="xs" variant="light" color="green" onClick={() => setPaymentModalOpened(true)}>
                {t('bookings.recordPaymentButton')}
              </Button>
            )}
            {canConfirm && (
              <Button size="xs" variant="light" color="green" onClick={handleConfirm} loading={confirmMutation.isPending}>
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
      />
      <FillGuestDataModal
        opened={guestDataModalOpened}
        onClose={() => setGuestDataModalOpened(false)}
        booking={booking}
        onSaved={refetchBooking}
      />
    </Stack>
  )
}
