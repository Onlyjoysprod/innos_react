import { Button, Group, Modal, NumberInput, Stack } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useUpdateTotalPrice } from './api'

interface EditTotalPriceModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  currentTotalPrice: string
  currency: string
}

export function EditTotalPriceModal({
  opened,
  onClose,
  bookingId,
  currentTotalPrice,
  currency,
}: EditTotalPriceModalProps) {
  const { t } = useTranslation()
  const [price, setPrice] = useState<number | ''>('')
  const mutation = useUpdateTotalPrice(bookingId)

  useSyncEffect([opened, currentTotalPrice], () => {
    if (opened) setPrice(Number(currentTotalPrice))
  })

  const handleSubmit = async () => {
    if (price === '') return
    try {
      await mutation.mutateAsync(String(price))
      notifications.show({ color: 'green', message: t('bookings.services.priceUpdatedMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.editTotalPriceTitle')}>
      <Stack gap="sm">
        <NumberInput
          label={t('bookings.details.totalPriceLabel')}
          value={price}
          onChange={(value) => setPrice(value === '' ? '' : Number(value))}
          min={0}
          decimalScale={2}
          suffix={` ${currencySymbol(currency)}`}
          autoFocus
        />
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={price === ''} loading={mutation.isPending}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
