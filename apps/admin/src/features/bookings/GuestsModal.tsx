import { Button, Divider, Group, Modal, Select, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1HotelsList, useV1UnitCategoriesList, useV1UnitsList, useV1UsersMeRetrieve, type Booking } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { getMaxChildAge } from '../../shared/utils/childAge'
import { useAddGuest, useRemoveGuest, useUpdateGuestsCount } from './api'
import { GuestSlotForm } from './GuestSlotForm'

interface GuestsModalProps {
  opened: boolean
  onClose: () => void
  booking: Booking
  onSaved: () => void
}

export function GuestsModal({ opened, onClose, booking, onSaved }: GuestsModalProps) {
  const { t } = useTranslation()
  const [newChildAge, setNewChildAge] = useState('0')

  const { data: unitsData } = useV1UnitsList({ page: 1, page_size: 200 }, { query: { enabled: opened } })
  const { data: categoriesData } = useV1UnitCategoriesList({ page: 1, page_size: 200 }, { query: { enabled: opened } })
  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: opened } })
  const { data: me } = useV1UsersMeRetrieve()

  const unit = unitsData?.results.find((u) => u.id === booking.unit)
  // Ребёнка можно добавить к любой брони независимо от настройки
  // use_child_pricing тарифного плана — этот флаг управляет только тем,
  // применяется ли отдельная детская цена, а не тем, можно ли вообще
  // зарегистрировать гостя-ребёнка (backend: bookings/models.py
  // BookingGuest.clean(), смягчено 2026-07-22).
  const maxChildAge = unit ? getMaxChildAge(unit, categoriesData?.results ?? [], hotelsData?.results ?? [], me) : 0
  const childAgeOptions = Array.from({ length: maxChildAge + 1 }, (_, age) => ({
    value: String(age),
    label: age === 0 ? t('bookings.form.childAgeUnderOne') : t('bookings.form.childAgeYears', { age }),
  }))

  const updateGuestsCountMutation = useUpdateGuestsCount(booking.id)
  const addGuestMutation = useAddGuest(booking.id)
  const removeGuestMutation = useRemoveGuest(booking.id)

  // Отсортировано по id (порядку добавления), а не оставлено в том порядке,
  // в котором вернул backend — API не гарантирует порядок строк, и
  // переключение is_main (UPDATE на двух строках) заметно перетасовывало
  // этот список при каждом переключении, что выглядело так, будто
  // приложение теряет из виду, кто есть кто.
  const sortedBookingGuests = [...booking.booking_guests].sort((a, b) => a.id - b.id)
  const childGuests = sortedBookingGuests.filter((bg) => bg.child_age != null)
  const adultGuests = sortedBookingGuests.filter((bg) => bg.child_age == null)
  const guestsCount = booking.guests_count ?? 1
  const adultSlotCount = Math.max(guestsCount - childGuests.length, adultGuests.length)
  const missingAdultSlots = Math.max(adultSlotCount - adultGuests.length, 0)

  const handleAddAdult = async () => {
    try {
      await updateGuestsCountMutation.mutateAsync(guestsCount + 1)
      onSaved()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  // Пустой слот взрослого — ещё не настоящая строка BookingGuest — это
  // просто разрыв между guests_count и тем, что реально зарегистрировано,
  // поэтому "удаление" одного просто снижает guests_count обратно.
  // Подтверждение не нужно (ничего не теряется), согласуется с собственным
  // поведением удаления пустой формы в GuestSlotForm.
  const handleRemoveBlankAdult = async () => {
    try {
      await updateGuestsCountMutation.mutateAsync(guestsCount - 1)
      onSaved()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleAddChild = async () => {
    try {
      await addGuestMutation.mutateAsync({ child_age: Number(newChildAge) })
      // Сохраняет уже зарегистрированные/пустые слоты взрослых стабильными
      // — без этого новый ребёнок молча "съел" бы один из них, поскольку
      // количество слотов взрослых выводится как guests_count минус
      // зарегистрированные дети.
      await updateGuestsCountMutation.mutateAsync(guestsCount + 1)
      onSaved()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleRemoveGuest = async (bookingGuestId: number) => {
    try {
      await removeGuestMutation.mutateAsync(bookingGuestId)
      onSaved()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.guestData.modalTitle')} size="lg">
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t('bookings.guestData.guestsCountLabel')}: {guestsCount}
        </Text>

        <Divider label={t('bookings.guestData.adultsSectionLabel')} labelPosition="left" />
        {adultGuests.map((bg) => (
          <GuestSlotForm
            key={bg.id}
            bookingId={booking.id}
            isChild={false}
            existingGuest={bg.guest_data ?? undefined}
            existingBookingGuestId={bg.id}
            isMain={bg.is_main ?? false}
            onDelete={bg.is_main ? undefined : () => handleRemoveGuest(bg.id)}
            onSaved={onSaved}
          />
        ))}
        {Array.from({ length: missingAdultSlots }).map((_, index) => (
          <GuestSlotForm
            key={`new-adult-${index}`}
            bookingId={booking.id}
            isChild={false}
            onDelete={handleRemoveBlankAdult}
            onSaved={onSaved}
          />
        ))}
        <Group justify="flex-end">
          <Button
            size="xs"
            variant="default"
            onClick={handleAddAdult}
            loading={updateGuestsCountMutation.isPending}
          >
            {t('bookings.guestData.addAdultButton')}
          </Button>
        </Group>

        <Divider label={t('bookings.guestData.childrenSectionLabel')} labelPosition="left" />
        {childGuests.map((bg) => (
          <GuestSlotForm
            key={bg.id}
            bookingId={booking.id}
            isChild
            childAge={bg.child_age ?? undefined}
            existingGuest={bg.guest_data ?? undefined}
            existingBookingGuestId={bg.id}
            onDelete={() => handleRemoveGuest(bg.id)}
            onSaved={onSaved}
          />
        ))}
        <Group gap="xs" wrap="nowrap">
          <Select data={childAgeOptions} value={newChildAge} onChange={(v) => v && setNewChildAge(v)} style={{ flex: 1 }} allowDeselect={false} />
          <Button
            variant="default"
            onClick={handleAddChild}
            loading={addGuestMutation.isPending || updateGuestsCountMutation.isPending}
          >
            {t('bookings.guestData.addChildButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
