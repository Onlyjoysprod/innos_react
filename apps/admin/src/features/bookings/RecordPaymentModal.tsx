import { Button, Group, Modal, NumberInput, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useRecordManualPayment } from './api'

interface RecordPaymentModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  amountDue: string
  currency: string
}

export function RecordPaymentModal({ opened, onClose, bookingId, amountDue, currency }: RecordPaymentModalProps) {
  const { t } = useTranslation()
  const [amount, setAmount] = useState<number | ''>('')
  const mutation = useRecordManualPayment(bookingId)
  const maxAmount = Number(amountDue)

  useSyncEffect([opened], () => {
    if (opened) setAmount('')
  })

  const handleSubmit = async () => {
    if (amount === '' || amount <= 0) return
    try {
      await mutation.mutateAsync(String(amount))
      notifications.show({ color: 'green', message: t('bookings.recordPaymentSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.recordPaymentActionTitle')}>
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t('bookings.recordPaymentActionBody', { amount: formatMoney(amountDue, currency) })}
        </Text>

        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="sm" fw={500}>
            {t('bookings.recordPaymentAmountLabel')}
          </Text>
          <Button size="compact-xs" variant="subtle" onClick={() => setAmount(maxAmount)}>
            {t('bookings.recordPaymentFullButton')}
          </Button>
        </Group>
        <NumberInput
          value={amount}
          onChange={(value) => setAmount(value === '' ? '' : Number(value))}
          min={0.01}
          max={maxAmount}
          clampBehavior="strict"
          decimalScale={2}
          suffix={` ${currencySymbol(currency)}`}
          required
        />

        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={amount === '' || Number(amount) <= 0}
            loading={mutation.isPending}
          >
            {t('bookings.recordPaymentButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
