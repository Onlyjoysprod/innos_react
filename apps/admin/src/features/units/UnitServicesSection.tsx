import { ActionIcon, Button, Group, Select, Stack, Switch, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1ServicesList } from '@innos/api'
import { IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { useAddUnitServices, useRemoveUnitServices, useUnitServices, useUpdateUnitServiceAvailability } from './api'

interface UnitServicesSectionProps {
  unitId: number
  currency: string | null | undefined
}

export function UnitServicesSection({ unitId, currency }: UnitServicesSectionProps) {
  const { t } = useTranslation()
  const [serviceId, setServiceId] = useState<string | null>(null)

  const { data: unitServices } = useUnitServices(unitId)
  const { data: catalogData } = useV1ServicesList({ page: 1, page_size: 200 })

  const addMutation = useAddUnitServices(unitId)
  const updateMutation = useUpdateUnitServiceAvailability(unitId)
  const removeMutation = useRemoveUnitServices(unitId)

  // Эндпоинт списка не гарантирует стабильный порядок (может перетасовать
  // после toggle/refetch) — сортируем по id (порядку добавления), чтобы строки
  // не прыгали у владельца во время редактирования доступности.
  const sortedUnitServices = [...(unitServices ?? [])].sort((a, b) => a.id - b.id)
  const attachedServiceIds = new Set(sortedUnitServices.map((us) => us.service))
  const serviceOptions = (catalogData?.results ?? [])
    .filter((service) => !attachedServiceIds.has(service.id))
    .map((service) => ({ value: String(service.id), label: service.name }))

  const handleAdd = async () => {
    if (!serviceId) return
    try {
      await addMutation.mutateAsync([Number(serviceId)])
      setServiceId(null)
      notifications.show({ color: 'green', message: t('units.form.services.addedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleToggleAvailable = async (serviceId: number, isAvailable: boolean) => {
    try {
      await updateMutation.mutateAsync(serviceId, isAvailable)
      notifications.show({ color: 'green', message: t('units.form.services.availabilityUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleRemove = async (serviceId: number) => {
    try {
      await removeMutation.mutateAsync([serviceId])
      notifications.show({ color: 'green', message: t('units.form.services.removedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        {t('units.form.services.sectionHint')}
      </Text>

      {sortedUnitServices.length > 0 && (
        <Stack gap="xs">
          {sortedUnitServices.map((us) => (
            <Group key={us.id} justify="space-between" wrap="nowrap">
              <div>
                <Text size="sm">{us.service_name}</Text>
                <Text size="xs" c="dimmed">
                  {formatMoney(us.service_price, currency)}
                </Text>
              </div>
              <Group gap="xs" wrap="nowrap">
                <Switch
                  size="sm"
                  checked={us.is_available ?? true}
                  onChange={(event) => handleToggleAvailable(us.service, event.currentTarget.checked)}
                  label={
                    us.is_available
                      ? t('units.form.services.availableLabel')
                      : t('units.form.services.unavailableLabel')
                  }
                />
                <ActionIcon
                  variant="subtle"
                  color="red"
                  aria-label={t('common.delete')}
                  onClick={() => handleRemove(us.service)}
                  loading={removeMutation.isPending}
                >
                  <IconTrash size={14} />
                </ActionIcon>
              </Group>
            </Group>
          ))}
        </Stack>
      )}

      <Group align="flex-end" gap="xs" wrap="nowrap">
        <Select
          label={t('units.form.services.addServiceLabel')}
          placeholder={t('units.form.services.addServicePlaceholder')}
          data={serviceOptions}
          value={serviceId}
          onChange={setServiceId}
          searchable
          style={{ flex: 1 }}
        />
        <Button onClick={handleAdd} disabled={!serviceId} loading={addMutation.isPending}>
          {t('common.add')}
        </Button>
      </Group>
    </Stack>
  )
}
