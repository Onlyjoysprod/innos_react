import { Button, Group, Modal, Stack, TextInput } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import type { RatePlan } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useDuplicateRatePlan } from './api'

interface DuplicateRatePlanModalProps {
  ratePlan?: RatePlan
  onClose: () => void
  onSuccess?: () => void
}

export function DuplicateRatePlanModal({ ratePlan, onClose, onSuccess }: DuplicateRatePlanModalProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')

  // ratePlan становится undefined между рендерами после закрытия (состояние opened
  // выводится из его наличия) — хуку мутации нужен стабильный id, поэтому используем
  // 0 как запасной вариант и никогда фактически не вызываем его, пока окно закрыто.
  const duplicateMutation = useDuplicateRatePlan(ratePlan?.id ?? 0)

  const handleClose = () => {
    setName('')
    onClose()
  }

  const handleConfirm = async () => {
    try {
      await duplicateMutation.mutateAsync({ name: name.trim() || undefined })
      notifications.show({ color: 'green', message: t('ratePlans.list.duplicatedMessage') })
      onSuccess?.()
      handleClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={Boolean(ratePlan)} onClose={handleClose} title={t('ratePlans.list.duplicateTitle')}>
      <Stack gap="sm">
        <TextInput
          label={t('ratePlans.list.duplicateNameLabel')}
          placeholder={ratePlan ? `${ratePlan.name} (${t('ratePlans.list.duplicateCopySuffix')})` : ''}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={handleClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleConfirm} loading={duplicateMutation.isPending}>
            {t('ratePlans.list.duplicateButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
