import { Button, Checkbox, Group, Modal, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useConfirmBooking, useRecordManualPayment } from './api'

interface ConfirmBookingModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  depositAmount?: string
  currency: string
}

export function ConfirmBookingModal({
  opened,
  onClose,
  bookingId,
  depositAmount,
  currency,
}: ConfirmBookingModalProps) {
  const { t } = useTranslation()
  const [depositPaid, setDepositPaid] = useState(false)
  const confirmMutation = useConfirmBooking(bookingId)
  const recordPaymentMutation = useRecordManualPayment(bookingId)

  useSyncEffect([opened], () => {
    if (opened) setDepositPaid(false)
  })

  const handleConfirm = async () => {
    try {
      await confirmMutation.mutateAsync()
      // Деньги депозита никогда не проходят через платформу — только
      // владелец знает, что они реально поступили, поэтому это тот самый
      // момент, когда можно избавить его от повторного захода, чтобы
      // записать это отдельно.
      if (depositAmount && depositPaid) {
        await recordPaymentMutation.mutateAsync(depositAmount)
      }
      notifications.show({ color: 'green', message: t('bookings.confirmSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.confirmActionTitle')}>
      <Stack gap="sm">
        {depositAmount && (
          <Checkbox
            label={t('bookings.confirmDepositCheckboxLabel', { amount: formatMoney(depositAmount, currency) })}
            checked={depositPaid}
            onChange={(event) => setDepositPaid(event.currentTarget.checked)}
          />
        )}
        {depositAmount && (
          <Text size="xs" c="dimmed">
            {t('bookings.confirmDepositHint')}
          </Text>
        )}
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            color="green"
            onClick={handleConfirm}
            loading={confirmMutation.isPending || recordPaymentMutation.isPending}
          >
            {t('bookings.confirmButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
