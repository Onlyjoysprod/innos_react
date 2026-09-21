import { ActionIcon, Button, Group, Select, Stack, Switch, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1ServicesList } from '@innos/api'
import { IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { useAddCategoryServices, useCategoryServices, useRemoveCategoryServices, useUpdateCategoryServiceAvailability } from './api'

interface CategoryServicesSectionProps {
  categoryId: number
  currency: string | null | undefined
}

export function CategoryServicesSection({ categoryId, currency }: CategoryServicesSectionProps) {
  const { t } = useTranslation()
  const [serviceId, setServiceId] = useState<string | null>(null)

  const { data: categoryServices } = useCategoryServices(categoryId)
  const { data: catalogData } = useV1ServicesList({ page: 1, page_size: 200 })

  const addMutation = useAddCategoryServices(categoryId)
  const updateMutation = useUpdateCategoryServiceAvailability(categoryId)
  const removeMutation = useRemoveCategoryServices(categoryId)

  // Та же забота о стабильном порядке, что и в UnitServicesSection — endpoint
  // списка может перетасовать порядок после toggle/refetch.
  const sortedCategoryServices = [...(categoryServices ?? [])].sort((a, b) => a.id - b.id)
  const attachedServiceIds = new Set(sortedCategoryServices.map((cs) => cs.service))
  const serviceOptions = (catalogData?.results ?? [])
    .filter((service) => !attachedServiceIds.has(service.id))
    .map((service) => ({ value: String(service.id), label: service.name }))

  const handleAdd = async () => {
    if (!serviceId) return
    try {
      await addMutation.mutateAsync([Number(serviceId)])
      setServiceId(null)
      notifications.show({ color: 'green', message: t('categories.form.services.addedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleToggleAvailable = async (serviceId: number, isAvailable: boolean) => {
    try {
      await updateMutation.mutateAsync(serviceId, isAvailable)
      notifications.show({ color: 'green', message: t('categories.form.services.availabilityUpdatedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleRemove = async (serviceId: number) => {
    try {
      await removeMutation.mutateAsync([serviceId])
      notifications.show({ color: 'green', message: t('categories.form.services.removedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        {t('categories.form.services.sectionHint')}
      </Text>

      {sortedCategoryServices.length > 0 && (
        <Stack gap="xs">
          {sortedCategoryServices.map((cs) => (
            <Group key={cs.id} justify="space-between" wrap="nowrap">
              <div>
                <Text size="sm">{cs.service_name}</Text>
                <Text size="xs" c="dimmed">
                  {formatMoney(cs.service_price, currency)}
                </Text>
              </div>
              <Group gap="xs" wrap="nowrap">
                <Switch
                  size="sm"
                  checked={cs.is_available ?? true}
                  onChange={(event) => handleToggleAvailable(cs.service, event.currentTarget.checked)}
                  label={
                    cs.is_available
                      ? t('categories.form.services.availableLabel')
                      : t('categories.form.services.unavailableLabel')
                  }
                />
                <ActionIcon
                  variant="subtle"
                  color="red"
                  aria-label={t('common.delete')}
                  onClick={() => handleRemove(cs.service)}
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
          label={t('categories.form.services.addServiceLabel')}
          placeholder={t('categories.form.services.addServicePlaceholder')}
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
