import { Button, Card, Divider, Group, List, Radio, Stack, Text } from '@mantine/core'
import type { Tariff } from '@innos/api'
import { IconCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney } from '../../shared/utils/currency'
import type { TariffPlanGroup } from './groupTariffsByPlan'

interface TariffCardProps {
  group: TariffPlanGroup
  onConnect: (tariff: Tariff) => void
}

export function TariffCard({ group, onConnect }: TariffCardProps) {
  const { t } = useTranslation()
  const [selectedId, setSelectedId] = useState(group.variants[0].id)
  const selected = group.variants.find((variant) => variant.id === selectedId) ?? group.variants[0]

  const limits: Array<{ key: string; label: string; value: number | undefined }> = [
    { key: 'hotels', label: t('tariffs.card.maxHotels'), value: group.plan.max_hotels },
    { key: 'units', label: t('tariffs.card.maxUnits'), value: group.plan.max_units },
    { key: 'services', label: t('tariffs.card.maxServices'), value: group.plan.max_services },
    { key: 'managers', label: t('tariffs.card.maxManagers'), value: group.plan.max_managers },
    { key: 'salesChannels', label: t('tariffs.card.maxSalesChannels'), value: group.plan.max_sales_channels },
    { key: 'widgets', label: t('tariffs.card.maxWidgets'), value: group.plan.max_widgets },
  ]

  return (
    <Card withBorder radius="md" padding="lg" h="100%">
      <Stack gap="sm" h="100%">
        <div>
          <Text fw={700} size="lg">
            {group.plan.name}
          </Text>
          {group.plan.description && (
            <Text size="sm" c="dimmed">
              {group.plan.description}
            </Text>
          )}
        </div>

        <List size="sm" spacing={4} icon={<IconCheck size={14} />}>
          {limits
            .filter((limit) => limit.value != null)
            .map((limit) => (
              <List.Item key={limit.key}>
                {t('tariffs.card.limitLine', { label: limit.label, count: limit.value })}
              </List.Item>
            ))}
        </List>

        <Divider />

        <Radio.Group value={String(selectedId)} onChange={(value) => setSelectedId(Number(value))}>
          <Stack gap={6}>
            {group.variants.map((variant) => (
              <Radio
                key={variant.id}
                value={String(variant.id)}
                label={
                  <Group justify="space-between" wrap="nowrap" gap="md">
                    <Text size="sm">{t('tariffs.card.durationDays', { count: variant.duration_days ?? 0 })}</Text>
                    <Text size="sm" fw={700}>
                      {formatMoney(variant.price, 'RUB')}
                    </Text>
                  </Group>
                }
                styles={{ label: { flex: 1 } }}
              />
            ))}
          </Stack>
        </Radio.Group>

        <Button mt="auto" fullWidth onClick={() => onConnect(selected)}>
          {t('tariffs.card.connectButton')}
        </Button>
      </Stack>
    </Card>
  )
}
