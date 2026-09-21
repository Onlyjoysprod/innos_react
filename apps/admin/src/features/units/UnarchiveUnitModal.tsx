import { Button, Center, Group, Loader, Modal, Select, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1HotelsList, useV1HotelsRetrieve, type Unit } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useSetUnitActive } from './api'

interface UnarchiveUnitModalProps {
  unit?: Unit
  onClose: () => void
  onSuccess?: () => void
}

// Восстановить юнит, чей отель сам всё ещё в архиве, "на место" нельзя —
// backend вместо этого требует перенести его в другой активный отель в том же
// запросе (units/views.py perform_update), что также сбрасывает категорию
// юнита на сервере. Отдельный (standalone) юнит, или юнит, чей отель всё ещё
// активен, восстанавливается простым подтверждением — эта модалка добавляет
// выбор отеля только тогда, когда он реально нужен.
export function UnarchiveUnitModal({ unit, onClose, onSuccess }: UnarchiveUnitModalProps) {
  const { t } = useTranslation()
  const [newHotelId, setNewHotelId] = useState<string | null>(null)

  const { data: currentHotel, isLoading: isHotelLoading } = useV1HotelsRetrieve(unit?.hotel ?? 0, {
    query: { enabled: Boolean(unit?.hotel) },
  })
  const needsNewHotel = Boolean(unit?.hotel) && !isHotelLoading && currentHotel != null && !currentHotel.is_active

  // Стандартный список GET /hotels/ уже исключает архивные отели — это как раз
  // тот набор, в который допустим перенос.
  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: needsNewHotel } })
  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({ value: String(h.id), label: h.name }))

  const setActiveMutation = useSetUnitActive()

  const handleClose = () => {
    setNewHotelId(null)
    onClose()
  }

  const handleConfirm = async () => {
    if (!unit) return
    try {
      await setActiveMutation.mutateAsync(unit.id, true, needsNewHotel ? Number(newHotelId) : undefined)
      notifications.show({ color: 'green', message: t('units.list.unarchivedMessage') })
      onSuccess?.()
      handleClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const isLoading = Boolean(unit?.hotel) && isHotelLoading

  return (
    <Modal opened={Boolean(unit)} onClose={handleClose} title={t('units.list.unarchiveTitle')}>
      <Stack gap="sm">
        {isLoading ? (
          <Center p="md">
            <Loader size="sm" />
          </Center>
        ) : needsNewHotel ? (
          <>
            <Text size="sm">{t('units.list.unarchiveHotelArchivedHint')}</Text>
            <Select
              label={t('units.list.unarchiveNewHotelLabel')}
              placeholder={t('units.list.unarchiveNewHotelPlaceholder')}
              data={hotelOptions}
              value={newHotelId}
              onChange={setNewHotelId}
              searchable
              required
            />
          </>
        ) : (
          <Text size="sm">{t('units.list.unarchiveConfirm', { name: unit?.name ?? '' })}</Text>
        )}
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={handleClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isLoading || (needsNewHotel && !newHotelId)}
            loading={setActiveMutation.isPending}
          >
            {t('common.restore')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
