import { ActionIcon, Button, Group, Modal, NumberInput, Select, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { IconTrash } from '@tabler/icons-react'
import { useV1ServicesList, type Booking } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { useAddService, useRemoveService } from './api'

interface BookingServicesModalProps {
  opened: boolean
  onClose: () => void
  booking: Booking
}

export function BookingServicesModal({ opened, onClose, booking }: BookingServicesModalProps) {
  const { t } = useTranslation()
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState<number | ''>(1)
  const [priceOverride, setPriceOverride] = useState<number | ''>('')

  const { data: servicesData } = useV1ServicesList({ page: 1, page_size: 200 }, { query: { enabled: opened } })
  const serviceOptions = (servicesData?.results ?? [])
    .filter((s) => s.is_active)
    .map((s) => ({ value: String(s.id), label: `${s.name}${s.price ? ` — ${formatMoney(s.price, s.currency)}` : ''}` }))

  const addServiceMutation = useAddService(booking.id)
  const removeServiceMutation = useRemoveService(booking.id)

  const handleAdd = async () => {
    if (!serviceId || quantity === '' || quantity < 1) return
    try {
      await addServiceMutation.mutateAsync({
        service_id: Number(serviceId),
        quantity,
        price_override: priceOverride === '' ? undefined : String(priceOverride),
      })
      notifications.show({ color: 'green', message: t('bookings.services.addedMessage') })
      setServiceId(null)
      setQuantity(1)
      setPriceOverride('')
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleRemove = (serviceId: number, serviceName: string) => {
    modals.openConfirmModal({
      title: t('bookings.services.deleteTitle'),
      children: <Text size="sm">{t('bookings.services.deleteBody', { name: serviceName })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await removeServiceMutation.mutateAsync(serviceId)
          notifications.show({ color: 'green', message: t('bookings.services.removedMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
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
                <Group gap="xs" wrap="nowrap">
                  <Text size="sm">{formatMoney(service.price_at_booking, booking.currency)}</Text>
                  <ActionIcon
                    size="xs"
                    variant="subtle"
                    color="red"
                    aria-label={t('common.delete')}
                    onClick={() => handleRemove(service.service_id, service.service_name)}
                  >
                    <IconTrash size={12} />
                  </ActionIcon>
                </Group>
              </Group>
            ))}
          </Stack>
        )}

        <Stack gap="xs">
          <Select
            label={t('bookings.services.addServiceLabel')}
            placeholder={t('bookings.services.addServicePlaceholder')}
            data={serviceOptions}
            value={serviceId}
            onChange={setServiceId}
            searchable
          />
          <Group align="flex-end" gap="xs" wrap="nowrap">
            <NumberInput
              label={t('bookings.services.quantityLabel')}
              value={quantity}
              onChange={(value) => setQuantity(value === '' ? '' : Number(value))}
              min={1}
              style={{ flex: 1 }}
            />
            <NumberInput
              label={t('bookings.services.priceOverrideLabel')}
              placeholder={t('bookings.services.priceOverridePlaceholder')}
              value={priceOverride}
              onChange={(value) => setPriceOverride(value === '' ? '' : Number(value))}
              min={0}
              decimalScale={2}
              suffix={` ${currencySymbol(booking.currency)}`}
              style={{ flex: 1 }}
            />
            <Button onClick={handleAdd} disabled={!serviceId} loading={addServiceMutation.isPending}>
              {t('common.add')}
            </Button>
          </Group>
        </Stack>

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
