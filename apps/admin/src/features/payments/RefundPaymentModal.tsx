import { Button, Group, Modal, NumberInput, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { useRefundPayment } from './api'

interface RefundPaymentModalProps {
  opened: boolean
  onClose: () => void
  paymentId: number
  totalAmount: string
  refundedAmount: string | null | undefined
  currency: string | undefined
}

export function RefundPaymentModal({
  opened,
  onClose,
  paymentId,
  totalAmount,
  refundedAmount,
  currency,
}: RefundPaymentModalProps) {
  const { t } = useTranslation()
  const maxAmount = Number(totalAmount) - Number(refundedAmount ?? 0)
  // Это модальное окно рендерится только пока открыто (монтируется заново при
  // каждом открытии, см. условный рендер PaymentsListPage), поэтому обычного
  // начального состояния — без useSyncEffect — достаточно, чтобы по умолчанию
  // подставить всю оставшуюся сумму.
  const [amount, setAmount] = useState<number | ''>(maxAmount)
  const mutation = useRefundPayment()

  const handleSubmit = async () => {
    if (amount === '' || amount <= 0) return
    try {
      await mutation.mutateAsync(paymentId, String(amount))
      notifications.show({ color: 'green', message: t('payments.list.refundSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('payments.list.refundConfirmTitle')}>
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t('payments.list.refundConfirmBody', { amount: formatMoney(maxAmount, currency) })}
        </Text>

        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="sm" fw={500}>
            {t('payments.list.refundAmountLabel')}
          </Text>
          <Button size="compact-xs" variant="subtle" onClick={() => setAmount(maxAmount)}>
            {t('payments.list.refundFullButton')}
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
            {t('payments.list.refundButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
