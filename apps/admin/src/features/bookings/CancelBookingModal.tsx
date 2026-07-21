import { Button, Group, Modal, NumberInput, Stack, Text, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { getCancellationPreview, useCancelBooking, useRecordManualRefund, type CancellationPreview } from './api'

interface CancelBookingModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
}

export function CancelBookingModal({ opened, onClose, bookingId }: CancelBookingModalProps) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<CancellationPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [refundAmount, setRefundAmount] = useState<number | ''>('')
  const [comment, setComment] = useState('')
  const cancelMutation = useCancelBooking(bookingId)
  const refundMutation = useRecordManualRefund(bookingId)

  useEffect(() => {
    if (!opened) {
      setPreview(null)
      setComment('')
      return
    }
    setPreviewLoading(true)
    getCancellationPreview(bookingId)
      .then((data) => {
        setPreview(data)
        setRefundAmount(Number(data.owner_settlement_amount))
      })
      .catch((error) => notifications.show({ color: 'red', message: extractErrorMessage(error) }))
      .finally(() => setPreviewLoading(false))
  }, [opened, bookingId])

  const penalty = Number(preview?.penalty_amount ?? 0)
  const serviceFeeRefund = Number(preview?.refund_via_platform ?? 0)
  const manualPaid = Number(preview?.manual_paid ?? 0)

  const handleConfirm = async () => {
    try {
      await cancelMutation.mutateAsync(comment.trim() ? comment.trim() : undefined)
      // Manual money never passed through the platform, so recording what
      // the owner actually gave back is a separate, optional bookkeeping
      // step — only relevant when there was manual money to begin with.
      if (manualPaid > 0) {
        await refundMutation.mutateAsync(refundAmount === '' ? undefined : String(refundAmount))
      }
      notifications.show({ color: 'green', message: t('bookings.cancelSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.cancelActionTitle')}>
      <Stack gap="sm">
        <Text size="sm">{t('bookings.cancelActionBody')}</Text>

        {!previewLoading && preview && (
          <>
            {penalty > 0 && (
              <Text size="sm">{t('bookings.cancelPreview.penaltyLabel', { amount: preview.penalty_amount })}</Text>
            )}
            {manualPaid > 0 && (
              <Text size="sm">{t('bookings.cancelPreview.paidLabel', { amount: preview.manual_paid })}</Text>
            )}
            {serviceFeeRefund > 0 &&
              (preview.service_fee_refund_auto ? (
                <Text size="sm" c="teal">
                  {t('bookings.cancelPreview.serviceFeeAutoRefund', { amount: preview.refund_via_platform })}
                </Text>
              ) : (
                <Text size="sm" c="orange">
                  {t('bookings.cancelPreview.serviceFeeManualRefund')}
                </Text>
              ))}

            {manualPaid > 0 && (
              <Stack gap={4}>
                <Group justify="space-between" gap="xs" wrap="nowrap">
                  <Text size="sm" fw={500}>
                    {t('bookings.cancelPreview.refundAmountLabel')}
                  </Text>
                  <Group gap={4}>
                    <Button
                      size="compact-xs"
                      variant="subtle"
                      onClick={() => setRefundAmount(Number(preview.owner_settlement_amount))}
                    >
                      {t('bookings.cancelPreview.refundPenaltyButton')}
                    </Button>
                    <Button size="compact-xs" variant="subtle" onClick={() => setRefundAmount(manualPaid)}>
                      {t('bookings.cancelPreview.refundFullButton')}
                    </Button>
                  </Group>
                </Group>
                <NumberInput
                  value={refundAmount}
                  onChange={(value) => setRefundAmount(value === '' ? '' : Number(value))}
                  min={0}
                  max={manualPaid}
                  decimalScale={2}
                  description={t('bookings.cancelPreview.refundAmountHint', {
                    amount: preview.owner_settlement_amount,
                  })}
                />
              </Stack>
            )}
          </>
        )}

        <Textarea
          label={t('bookings.cancelCommentLabel')}
          placeholder={t('bookings.cancelCommentPlaceholder')}
          value={comment}
          onChange={(event) => setComment(event.currentTarget.value)}
          autosize
          minRows={2}
        />

        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            color="red"
            onClick={handleConfirm}
            loading={cancelMutation.isPending || refundMutation.isPending}
            disabled={previewLoading}
          >
            {t('bookings.cancelButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
