import { Button, Group, Modal, NumberInput, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useRecordManualRefund } from './api'

interface RecordRefundModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  // booking.paid_amount уже учитывает любой более ранний ручной возврат
  // (см. Booking.get_manual_paid_amount), поэтому это же значение служит
  // максимальной суммой к возврату прямо сейчас — отдельное вычитание
  // «уже возвращено» не требуется.
  paidAmount: string
  currency: string | undefined
}

export function RecordRefundModal({ opened, onClose, bookingId, paidAmount, currency }: RecordRefundModalProps) {
  const { t } = useTranslation()
  const [amount, setAmount] = useState<number | ''>('')
  const mutation = useRecordManualRefund(bookingId)
  const maxAmount = Number(paidAmount)

  useSyncEffect([opened], () => {
    if (opened) setAmount(maxAmount)
  })

  const handleSubmit = async () => {
    if (amount === '' || amount <= 0) return
    try {
      // Всегда явная сумма — дефолт `amount` в самой мутации откатывается
      // к итоговой сумме из cancellation-preview, что здесь не подходит
      // (это бронирование не отменяется).
      await mutation.mutateAsync(String(amount))
      notifications.show({ color: 'green', message: t('bookings.recordRefundSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.recordRefundActionTitle')}>
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t('bookings.recordRefundActionBody', { amount: formatMoney(maxAmount, currency) })}
        </Text>

        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="sm" fw={500}>
            {t('bookings.recordRefundAmountLabel')}
          </Text>
          <Button size="compact-xs" variant="subtle" onClick={() => setAmount(maxAmount)}>
            {t('bookings.recordRefundFullButton')}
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
            color="red"
            onClick={handleSubmit}
            disabled={amount === '' || Number(amount) <= 0}
            loading={mutation.isPending}
          >
            {t('bookings.recordRefundButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
