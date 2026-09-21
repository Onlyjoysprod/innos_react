import { Button, Checkbox, Group, Modal, NumberInput, Stack, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { EarlyLateModeEnum, useV1UnitsCheckinOptionsRetrieve } from '@innos/api'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { toIsoDate } from '../../shared/utils/date'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useUpdateCheckinOptions } from './api'

interface EditCheckinOptionsModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  unitId: number
  ratePlanId: number
  checkIn: string
  checkOut: string
  currency: string
  requestedEarlyCheckin: boolean
  earlyCheckinHours: number | null
  requestedLateCheckout: boolean
  lateCheckoutHours: number | null
}

export function EditCheckinOptionsModal({
  opened,
  onClose,
  bookingId,
  unitId,
  ratePlanId,
  checkIn,
  checkOut,
  currency,
  requestedEarlyCheckin: initialEarlyCheckin,
  earlyCheckinHours: initialEarlyCheckinHours,
  requestedLateCheckout: initialLateCheckout,
  lateCheckoutHours: initialLateCheckoutHours,
}: EditCheckinOptionsModalProps) {
  const { t } = useTranslation()
  const [requestedEarlyCheckin, setRequestedEarlyCheckin] = useState(false)
  const [earlyCheckinHours, setEarlyCheckinHours] = useState<number | ''>('')
  const [requestedLateCheckout, setRequestedLateCheckout] = useState(false)
  const [lateCheckoutHours, setLateCheckoutHours] = useState<number | ''>('')

  useSyncEffect(
    [opened, initialEarlyCheckin, initialEarlyCheckinHours, initialLateCheckout, initialLateCheckoutHours],
    () => {
      if (!opened) return
      setRequestedEarlyCheckin(initialEarlyCheckin)
      setEarlyCheckinHours(initialEarlyCheckinHours ?? '')
      setRequestedLateCheckout(initialLateCheckout)
      setLateCheckoutHours(initialLateCheckoutHours ?? '')
    },
  )

  // Та же проверка доступности/оценки стоимости, что использует форма
  // создания — бронь не может заново ЗАПРОСИТЬ опцию, которая больше
  // недоступна (например, с тех пор въехала соседняя бронь), но если у неё
  // уже есть эта опция, она всё равно должна быть удаляемой независимо от
  // этого, отсюда `|| initial...` ниже.
  const { data: checkinOptions } = useV1UnitsCheckinOptionsRetrieve(
    unitId,
    { rate_plan_id: ratePlanId, check_in: checkIn, check_out: checkOut },
    { query: { enabled: opened } },
  )
  const mutation = useUpdateCheckinOptions(bookingId)

  // checkin_options не возвращает причину для available: false (это может
  // быть тарифный план, период ограничения или соседняя бронь) — но
  // проживание, которое уже закончилось, — это то, что МЫ можем определить
  // на клиенте, поэтому для него есть собственное, более точное сообщение
  // вместо общего fallback.
  const isPastBooking = useMemo(() => checkOut < toIsoDate(new Date()), [checkOut])

  const earlyCheckinHourly = checkinOptions?.early_checkin.mode === EarlyLateModeEnum.hourly
  const lateCheckoutHourly = checkinOptions?.late_checkout.mode === EarlyLateModeEnum.hourly
  const canSubmit =
    (!requestedEarlyCheckin || !earlyCheckinHourly || earlyCheckinHours !== '') &&
    (!requestedLateCheckout || !lateCheckoutHourly || lateCheckoutHours !== '')

  // Ни один из разделов чекбоксов вообще не рендерится в этом случае (см.
  // ниже) — сохранять нечего, поэтому модалка предлагает только выход
  // (Отмена).
  const nothingAvailable =
    !checkinOptions?.early_checkin.available &&
    !initialEarlyCheckin &&
    !checkinOptions?.late_checkout.available &&
    !initialLateCheckout

  const handleSubmit = async () => {
    if (!canSubmit) return
    try {
      await mutation.mutateAsync({
        requested_early_checkin: requestedEarlyCheckin,
        early_checkin_hours: requestedEarlyCheckin && earlyCheckinHours !== '' ? earlyCheckinHours : undefined,
        requested_late_checkout: requestedLateCheckout,
        late_checkout_hours: requestedLateCheckout && lateCheckoutHours !== '' ? lateCheckoutHours : undefined,
      })
      notifications.show({ color: 'green', message: t('bookings.editCheckinOptionsSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.editCheckinOptionsTitle')}>
      <Stack gap="sm">
        {(checkinOptions?.early_checkin.available || initialEarlyCheckin) && (
          <Stack gap={4}>
            <Checkbox
              label={t('bookings.form.earlyCheckinLabel')}
              checked={requestedEarlyCheckin}
              onChange={(event) => setRequestedEarlyCheckin(event.currentTarget.checked)}
              description={
                checkinOptions?.early_checkin.estimated_fee != null
                  ? t('bookings.form.estimatedFeeHint', {
                      amount: formatMoney(checkinOptions.early_checkin.estimated_fee, currency),
                    })
                  : undefined
              }
            />
            {requestedEarlyCheckin && earlyCheckinHourly && (
              <NumberInput
                label={t('bookings.form.hoursLabel')}
                value={earlyCheckinHours}
                onChange={(value) => setEarlyCheckinHours(value === '' ? '' : Number(value))}
                min={1}
                required
              />
            )}
          </Stack>
        )}

        {(checkinOptions?.late_checkout.available || initialLateCheckout) && (
          <Stack gap={4}>
            <Checkbox
              label={t('bookings.form.lateCheckoutLabel')}
              checked={requestedLateCheckout}
              onChange={(event) => setRequestedLateCheckout(event.currentTarget.checked)}
              description={
                checkinOptions?.late_checkout.estimated_fee != null
                  ? t('bookings.form.estimatedFeeHint', {
                      amount: formatMoney(checkinOptions.late_checkout.estimated_fee, currency),
                    })
                  : undefined
              }
            />
            {requestedLateCheckout && lateCheckoutHourly && (
              <NumberInput
                label={t('bookings.form.hoursLabel')}
                value={lateCheckoutHours}
                onChange={(value) => setLateCheckoutHours(value === '' ? '' : Number(value))}
                min={1}
                required
              />
            )}
          </Stack>
        )}

        {nothingAvailable && (
          <Text size="sm" c="dimmed">
            {t(isPastBooking ? 'bookings.editCheckinOptionsPastMessage' : 'bookings.editCheckinOptionsNoneAvailable')}
          </Text>
        )}

        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          {!nothingAvailable && (
            <Button onClick={handleSubmit} disabled={!canSubmit} loading={mutation.isPending}>
              {t('common.save')}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  )
}
