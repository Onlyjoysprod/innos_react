import { Button, Divider, Group, Modal, NumberInput, Select, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useV1ServicesList, type Booking } from '@innos/api'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useAddService, useUpdateTotalPrice } from './api'

interface BookingServicesModalProps {
  opened: boolean
  onClose: () => void
  booking: Booking
}

export function BookingServicesModal({ opened, onClose, booking }: BookingServicesModalProps) {
  const { t } = useTranslation()
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState<number | ''>(1)
  const [customPrice, setCustomPrice] = useState<number | ''>('')

  useEffect(() => {
    if (opened) setCustomPrice('')
  }, [opened])

  const { data: servicesData } = useV1ServicesList({ page: 1, page_size: 200 }, { query: { enabled: opened } })
  const serviceOptions = (servicesData?.results ?? [])
    .filter((s) => s.is_active)
    .map((s) => ({ value: String(s.id), label: `${s.name}${s.price ? ` — ${s.price}` : ''}` }))

  const addServiceMutation = useAddService(booking.id)
  const updateTotalPriceMutation = useUpdateTotalPrice(booking.id)

  const handleAdd = async () => {
    if (!serviceId || quantity === '' || quantity < 1) return
    try {
      await addServiceMutation.mutateAsync({ service_id: Number(serviceId), quantity })
      notifications.show({ color: 'green', message: t('bookings.services.addedMessage') })
      setServiceId(null)
      setQuantity(1)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleSavePrice = async () => {
    if (customPrice === '') return
    try {
      await updateTotalPriceMutation.mutateAsync(String(customPrice))
      notifications.show({ color: 'green', message: t('bookings.services.priceUpdatedMessage') })
      setCustomPrice('')
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.services.modalTitle')} size="md">
      <Stack gap="md">
        {booking.booking_services.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t('bookings.services.emptyHint')}
          </Text>
        ) : (
          <Stack gap={4}>
            {booking.booking_services.map((service) => (
              <Group key={service.id} justify="space-between" wrap="nowrap">
                <Text size="sm" truncate>
                  {service.service_name} {service.quantity && service.quantity > 1 ? `× ${service.quantity}` : ''}
                </Text>
                <Text size="sm">{service.price_at_booking}</Text>
              </Group>
            ))}
          </Stack>
        )}

        <Group align="flex-end" gap="xs" wrap="nowrap">
          <Select
            label={t('bookings.services.addServiceLabel')}
            placeholder={t('bookings.services.addServicePlaceholder')}
            data={serviceOptions}
            value={serviceId}
            onChange={setServiceId}
            searchable
            style={{ flex: 1 }}
          />
          <NumberInput
            label={t('bookings.services.quantityLabel')}
            value={quantity}
            onChange={(value) => setQuantity(value === '' ? '' : Number(value))}
            min={1}
            w={90}
          />
          <Button onClick={handleAdd} disabled={!serviceId} loading={addServiceMutation.isPending}>
            {t('common.add')}
          </Button>
        </Group>

        <Divider />

        <Group align="flex-end" gap="xs" wrap="nowrap">
          <NumberInput
            label={t('bookings.customPriceLabel')}
            description={t('bookings.customPriceHint', { current: booking.total_price })}
            placeholder={t('bookings.customPricePlaceholder')}
            value={customPrice}
            onChange={(value) => setCustomPrice(value === '' ? '' : Number(value))}
            min={0}
            decimalScale={2}
            style={{ flex: 1 }}
          />
          <Button
            variant="default"
            onClick={handleSavePrice}
            disabled={customPrice === ''}
            loading={updateTotalPriceMutation.isPending}
          >
            {t('common.save')}
          </Button>
        </Group>

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
