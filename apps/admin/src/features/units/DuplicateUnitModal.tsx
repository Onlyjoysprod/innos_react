import { Button, Group, Modal, Stack, TextInput } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import type { Unit } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useDuplicateUnit } from './api'

interface DuplicateUnitModalProps {
  unit?: Unit
  onClose: () => void
  onSuccess?: () => void
}

export function DuplicateUnitModal({ unit, onClose, onSuccess }: DuplicateUnitModalProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')

  // unit равен undefined между рендерами после закрытия (состояние opened
  // вычисляется из его наличия) — мутационному хуку нужен стабильный id, поэтому
  // используем 0 как запасное значение и не вызываем мутацию, пока модалка закрыта.
  const duplicateMutation = useDuplicateUnit(unit?.id ?? 0)

  const handleClose = () => {
    setName('')
    onClose()
  }

  const handleConfirm = async () => {
    try {
      await duplicateMutation.mutateAsync({ name: name.trim() || undefined })
      notifications.show({ color: 'green', message: t('units.list.duplicatedMessage') })
      onSuccess?.()
      handleClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={Boolean(unit)} onClose={handleClose} title={t('units.list.duplicateTitle')}>
      <Stack gap="sm">
        <TextInput
          label={t('units.list.duplicateNameLabel')}
          placeholder={unit ? `${unit.name} (${t('units.list.duplicateCopySuffix')})` : ''}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={handleClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleConfirm} loading={duplicateMutation.isPending}>
            {t('units.list.duplicateButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
