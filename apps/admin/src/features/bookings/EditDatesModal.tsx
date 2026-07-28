import { Button, Group, Modal, NumberInput, Stack } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '@mantine/notifications'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { useResizeBooking } from './api'

interface EditDatesModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  checkIn: string
  checkOut: string
  currentTotalPrice: string
  currency: string
}

export function EditDatesModal({
  opened,
  onClose,
  bookingId,
  checkIn,
  checkOut,
  currentTotalPrice,
  currency,
}: EditDatesModalProps) {
  const { t } = useTranslation()
  const [range, setRange] = useState<[string | null, string | null]>([checkIn, checkOut])
  const [customPrice, setCustomPrice] = useState<number | ''>('')
  const mutation = useResizeBooking(bookingId)

  useEffect(() => {
    if (opened) {
      setRange([checkIn, checkOut])
      setCustomPrice('')
    }
  }, [opened, checkIn, checkOut])

  const handleSubmit = async () => {
    if (!range[0] || !range[1]) return
    try {
      await mutation.mutateAsync({
        check_in: range[0],
        check_out: range[1],
        ...(customPrice !== '' ? { total_price: String(customPrice) } : {}),
      })
      notifications.show({ color: 'green', message: t('bookings.resizeSuccessMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.editDatesTitle')}>
      <Stack gap="sm">
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={`${t('bookings.form.checkInLabel')} — ${t('bookings.form.checkOutLabel')}`}
          value={range}
          onChange={setRange}
        />
        <NumberInput
          label={t('bookings.customPriceLabel')}
          description={t('bookings.customPriceHint', { current: formatMoney(currentTotalPrice, currency) })}
          placeholder={t('bookings.customPricePlaceholder')}
          value={customPrice}
          onChange={(value) => setCustomPrice(value === '' ? '' : Number(value))}
          min={0}
          decimalScale={2}
          suffix={` ${currencySymbol(currency)}`}
        />
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!range[0] || !range[1]} loading={mutation.isPending}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
