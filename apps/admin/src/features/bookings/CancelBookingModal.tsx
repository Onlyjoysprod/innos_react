import { Button, Group, Modal, NumberInput, Stack, Text, Textarea } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1UsersMeRetrieve, type BookingSourceEnum } from '@innos/api'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { formatDateTimeRu } from '../../shared/utils/date'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { getCancellationPreview, useCancelBooking, useRecordManualRefund, type CancellationPreview } from './api'

interface CancelBookingModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  bookingNumber: string
  currency: string
  source: BookingSourceEnum
  cancellationRequestedAt: string | null
}

export function CancelBookingModal({
  opened,
  onClose,
  bookingId,
  bookingNumber,
  currency,
  source,
  cancellationRequestedAt,
}: CancelBookingModalProps) {
  const { t } = useTranslation()
  const { data: currentUser } = useV1UsersMeRetrieve()
  // A regular owner can't cancel a channel-sourced booking directly (its
  // status is owned by the sales channel) — this action only requests a
  // cancellation from support instead, see bookings/services.py
  // request_channel_booking_cancellation. A superuser bypasses that and
  // cancels for real, same as any other booking.
  const isChannelRequestFlow = source === 'channel' && !currentUser?.is_superuser
  const [preview, setPreview] = useState<CancellationPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [refundAmount, setRefundAmount] = useState<number | ''>('')
  const [comment, setComment] = useState('')
  // Only booking+refund-amount decisions need a second look — neither can be
  // undone afterwards (no un-cancel endpoint, and record_manual_refund is
  // just an accounting note nobody double-checks later). Skipped entirely
  // when there's no manual refund amount to get wrong (manualPaid === 0) —
  // a plain service_fee cancellation has nothing here worth re-confirming.
  const [confirmingSummary, setConfirmingSummary] = useState(false)
  const cancelMutation = useCancelBooking(bookingId)
  const refundMutation = useRecordManualRefund(bookingId)

  useSyncEffect([opened], () => {
    if (!opened) {
      setPreview(null)
      setComment('')
      setConfirmingSummary(false)
    }
  })

  useEffect(() => {
    if (!opened || isChannelRequestFlow) return
    // Kicks off the fetch below; there's no data yet to compute this from during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreviewLoading(true)
    getCancellationPreview(bookingId)
      .then((data) => {
        setPreview(data)
        setRefundAmount(Number(data.owner_settlement_amount))
      })
      .catch((error) => notifications.show({ color: 'red', message: extractErrorMessage(error) }))
      .finally(() => setPreviewLoading(false))
  }, [opened, bookingId, isChannelRequestFlow])

  const penalty = Number(preview?.penalty_amount ?? 0)
  const serviceFeeRefund = Number(preview?.refund_via_platform ?? 0)
  const manualPaid = Number(preview?.manual_paid ?? 0)

  const handlePrimaryClick = () => {
    if (manualPaid > 0 && !confirmingSummary) {
      setConfirmingSummary(true)
      return
    }
    void handleConfirm()
  }

  const handleConfirm = async () => {
    try {
      const result = await cancelMutation.mutateAsync(comment.trim() ? comment.trim() : undefined)
      if (result.status === 'cancellation_requested') {
        notifications.show({
          color: 'blue',
          message: result.already_requested
            ? t('bookings.cancelChannelAlreadyRequestedMessage')
            : t('bookings.cancelChannelRequestedMessage'),
        })
        onClose()
        return
      }
      // Manual money never passed through the platform, so recording what
      // the owner actually gave back is a separate, optional bookkeeping
      // step — only relevant when there was manual money to begin with.
      if (manualPaid > 0) {
        await refundMutation.mutateAsync(refundAmount === '' ? undefined : String(refundAmount), true)
      }
      notifications.show({ color: 'green', message: t('bookings.cancelSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  if (isChannelRequestFlow) {
    return (
      <Modal opened={opened} onClose={onClose} title={t('bookings.cancelChannelActionTitle')}>
        <Stack gap="sm">
          <Text size="sm">{t('bookings.cancelChannelActionBody')}</Text>

          {cancellationRequestedAt && (
            <Text size="sm" c="dimmed">
              {t('bookings.cancelChannelAlreadyRequestedHint', { date: formatDateTimeRu(cancellationRequestedAt) })}
            </Text>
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
            <Button color="orange" onClick={handleConfirm} loading={cancelMutation.isPending}>
              {t('bookings.cancelChannelRequestButton')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    )
  }

  if (confirmingSummary) {
    return (
      <Modal opened={opened} onClose={onClose} title={t('bookings.cancelPreview.confirmSummaryTitle')}>
        <Stack gap="sm">
          <Text size="sm" fw={600} c="red">
            {t('bookings.cancelPreview.confirmSummaryWarning')}
          </Text>
          <Text size="sm">
            {t('bookings.cancelPreview.confirmSummaryRefund', {
              amount: formatMoney(refundAmount === '' ? 0 : refundAmount, currency),
            })}
          </Text>
          {comment.trim() && (
            <Text size="sm" c="dimmed">
              {t('bookings.cancelCommentLabel')}: {comment.trim()}
            </Text>
          )}

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={() => setConfirmingSummary(false)}>
              {t('common.back')}
            </Button>
            <Button
              color="red"
              onClick={handlePrimaryClick}
              loading={cancelMutation.isPending || refundMutation.isPending}
            >
              {t('bookings.cancelButton')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    )
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.cancelActionTitle')}>
      <Stack gap="sm">
        <Text size="sm">{t('bookings.cancelActionBody')}</Text>

        {!previewLoading && preview && (
          <>
            {penalty > 0 && (
              <Text size="sm">
                {t('bookings.cancelPreview.penaltyLabel', { amount: formatMoney(preview.penalty_amount, currency) })}
              </Text>
            )}
            {manualPaid > 0 && (
              <Text size="sm">
                {t('bookings.cancelPreview.paidLabel', { amount: formatMoney(preview.manual_paid, currency) })}
              </Text>
            )}
            {serviceFeeRefund > 0 &&
              (preview.service_fee_refund_auto ? (
                <Text size="sm" c="teal">
                  {t('bookings.cancelPreview.serviceFeeAutoRefund', {
                    amount: formatMoney(preview.refund_via_platform, currency),
                  })}
                </Text>
              ) : (
                <Text size="sm" c="orange">
                  {t('bookings.cancelPreview.serviceFeeManualRefund', {
                    amount: formatMoney(preview.refund_via_platform, currency),
                    number: bookingNumber,
                  })}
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
                  clampBehavior="strict"
                  decimalScale={2}
                  suffix={` ${currencySymbol(currency)}`}
                  description={t('bookings.cancelPreview.refundAmountHint', {
                    amount: formatMoney(preview.owner_settlement_amount, currency),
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
            onClick={handlePrimaryClick}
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
