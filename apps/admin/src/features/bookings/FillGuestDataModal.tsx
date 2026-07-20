import { Divider, Modal, Stack } from '@mantine/core'
import type { Booking } from '@innos/api'
import { useTranslation } from 'react-i18next'
import { GuestSlotForm } from './GuestSlotForm'

interface FillGuestDataModalProps {
  opened: boolean
  onClose: () => void
  booking: Booking
  onSaved: () => void
}

export function FillGuestDataModal({ opened, onClose, booking, onSaved }: FillGuestDataModalProps) {
  const { t } = useTranslation()

  const childGuests = booking.booking_guests.filter((bg) => bg.child_age != null)
  const adultGuests = booking.booking_guests.filter((bg) => bg.child_age == null)
  const adultSlotCount = Math.max((booking.guests_count ?? 0) - childGuests.length, adultGuests.length)
  const missingAdultSlots = Math.max(adultSlotCount - adultGuests.length, 0)

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.guestData.modalTitle')} size="lg">
      <Stack gap="md">
        <Divider label={t('bookings.guestData.adultsSectionLabel')} labelPosition="left" />
        {adultGuests.map((bg) => (
          <GuestSlotForm
            key={bg.id}
            bookingId={booking.id}
            isChild={false}
            existingGuest={bg.guest_data ?? undefined}
            existingBookingGuestId={bg.id}
            onSaved={onSaved}
          />
        ))}
        {Array.from({ length: missingAdultSlots }).map((_, index) => (
          <GuestSlotForm key={`new-adult-${index}`} bookingId={booking.id} isChild={false} onSaved={onSaved} />
        ))}

        {childGuests.length > 0 && (
          <>
            <Divider label={t('bookings.guestData.childrenSectionLabel')} labelPosition="left" />
            {childGuests.map((bg) => (
              <GuestSlotForm
                key={bg.id}
                bookingId={booking.id}
                isChild
                childAge={bg.child_age ?? undefined}
                existingGuest={bg.guest_data ?? undefined}
                existingBookingGuestId={bg.id}
                onSaved={onSaved}
              />
            ))}
          </>
        )}

      </Stack>
    </Modal>
  )
}
