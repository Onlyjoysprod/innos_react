import { Badge, Divider, Group, Loader, Stack, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { useBooking } from './api'
import { formatDateRu, daysBetween } from '../../shared/utils/date'

interface BookingDetailsPopoverProps {
  bookingId: number
  opened: boolean
}

const STATUS_COLOR: Record<string, string> = {
  pending: 'yellow',
  confirmed: 'teal',
  completed: 'gray',
  canceled: 'red',
}

export function BookingDetailsPopover({ bookingId, opened }: BookingDetailsPopoverProps) {
  const { t } = useTranslation()
  const { data: booking, isLoading } = useBooking(bookingId, { query: { enabled: opened } })

  if (isLoading || !booking) {
    return (
      <Group justify="center" p="md" miw={260}>
        <Loader size="sm" />
      </Group>
    )
  }

  const mainGuest =
    booking.booking_guests.find((bg) => bg.is_main)?.guest_data ?? booking.booking_guests[0]?.guest_data

  const nights = daysBetween(booking.check_in, booking.check_out)

  return (
    <Stack gap={6} miw={280} maw={340}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} truncate>
          {mainGuest?.full_name ?? t('bookings.details.noGuest')}
        </Text>
        <Badge color={STATUS_COLOR[booking.status ?? ''] ?? 'gray'} size="sm">
          {t(`bookings.status.${booking.status}`)}
        </Badge>
      </Group>

      {mainGuest && (
        <Text size="xs" c="dimmed">
          {[mainGuest.phone, mainGuest.email].filter(Boolean).join(' · ')}
        </Text>
      )}

      <Divider />

      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.datesLabel')}</Text>
        <Text size="sm">
          {formatDateRu(booking.check_in)} – {formatDateRu(booking.check_out)}
        </Text>
      </Group>
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.nightsLabel')}</Text>
        <Text size="sm">{nights}</Text>
      </Group>
      <Group justify="space-between">
        <Text size="sm">{t('bookings.details.guestsCountLabel')}</Text>
        <Text size="sm">{booking.guests_count ?? 1}</Text>
      </Group>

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
    </Stack>
  )
}
