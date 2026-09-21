import { Badge, Button, Card, Divider, Group, SimpleGrid, Stack, Text, ThemeIcon, UnstyledButton } from '@mantine/core'
import type { Tariff } from '@innos/api'
import {
  IconBuildingSkyscraper,
  IconDoor,
  IconMail,
  IconPuzzle,
  IconReportMoney,
  IconTag,
  IconUsers,
  IconWorld,
} from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney } from '../../shared/utils/currency'
import type { TariffPlanGroup } from './groupTariffsByPlan'

interface TariffCardProps {
  group: TariffPlanGroup
  onConnect: (tariff: Tariff) => void
  // Текущий активный тариф пользователя относится к этому (trial) плану — предлагаем
  // просто остаться на нём вместо "Подключить", которая не сделает ничего нового.
  isCurrentTrial?: boolean
  onStayOnTrial?: () => void
}

export function TariffCard({ group, onConnect, isCurrentTrial = false, onStayOnTrial }: TariffCardProps) {
  const { t } = useTranslation()
  const [selectedId, setSelectedId] = useState(group.variants[0].id)
  const selected = group.variants.find((variant) => variant.id === selectedId) ?? group.variants[0]
  const hasMultipleVariants = group.variants.length > 1

  const limits: Array<{ key: string; label: string; value: number | undefined; icon: typeof IconDoor }> = [
    { key: 'hotels', label: t('tariffs.card.maxHotels'), value: group.plan.max_hotels, icon: IconBuildingSkyscraper },
    { key: 'units', label: t('tariffs.card.maxUnits'), value: group.plan.max_units, icon: IconDoor },
    {
      key: 'ratePlans',
      label: t('tariffs.card.maxRatePlans'),
      value: group.plan.max_rate_plans,
      icon: IconReportMoney,
    },
    { key: 'services', label: t('tariffs.card.maxServices'), value: group.plan.max_services, icon: IconTag },
    { key: 'managers', label: t('tariffs.card.maxManagers'), value: group.plan.max_managers, icon: IconUsers },
    {
      key: 'salesChannels',
      label: t('tariffs.card.maxSalesChannels'),
      value: group.plan.max_sales_channels,
      icon: IconWorld,
    },
    { key: 'widgets', label: t('tariffs.card.maxWidgets'), value: group.plan.max_widgets, icon: IconPuzzle },
    {
      key: 'emailTemplates',
      label: t('tariffs.card.maxEmailTemplates'),
      value: group.plan.max_email_templates,
      icon: IconMail,
    },
  ]

  // Вариант с самой дешёвой ценой за день — это база — более длинные варианты,
  // которые её обходят, получают бейдж "-X%". Сортировка по длительности (а не
  // по порядку цен группы), чтобы базой была действительно самая короткая
  // подписка, а не просто самая дешёвая.
  const byDuration = [...group.variants].sort((a, b) => (a.duration_days ?? 0) - (b.duration_days ?? 0))
  const dailyRateOf = (price: string | undefined, days: number | undefined) => Number(price ?? 0) / (days || 1)
  const baselineDailyRate = dailyRateOf(byDuration[0]?.price, byDuration[0]?.duration_days)

  return (
    <Card withBorder radius="md" padding="lg" h="100%">
      <Stack gap="sm" h="100%">
        <div>
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <Text fw={700} size="lg">
              {group.plan.name}
            </Text>
            {isCurrentTrial && (
              <Badge color="blue" variant="light">
                {t('tariffs.card.currentBadge')}
              </Badge>
            )}
          </Group>
          {group.plan.description && (
            <Text size="sm" c="dimmed">
              {group.plan.description}
            </Text>
          )}
        </div>

        <Stack gap={6}>
          {limits
            .filter((limit) => limit.value != null)
            .map((limit) => (
              <Group key={limit.key} gap={8} wrap="nowrap">
                <ThemeIcon variant="light" color="accent" size="sm" radius="xl">
                  <limit.icon size={13} />
                </ThemeIcon>
                <Text size="sm">{t('tariffs.card.limitLine', { label: limit.label, count: limit.value })}</Text>
              </Group>
            ))}
        </Stack>

        <Divider />

        {hasMultipleVariants ? (
          <SimpleGrid cols={Math.min(group.variants.length, 3)} spacing={6}>
            {group.variants.map((variant) => {
              const dailyRate = dailyRateOf(variant.price, variant.duration_days)
              const discountPct =
                baselineDailyRate > 0 ? Math.round((1 - dailyRate / baselineDailyRate) * 100) : 0
              const isSelected = variant.id === selectedId
              return (
                <UnstyledButton
                  key={variant.id}
                  onClick={() => setSelectedId(variant.id)}
                  p={8}
                  style={{
                    borderRadius: 'var(--mantine-radius-sm)',
                    border: `1.5px solid ${
                      isSelected ? 'var(--mantine-color-accent-6)' : 'var(--mantine-color-gray-3)'
                    }`,
                    backgroundColor: isSelected ? 'var(--mantine-color-accent-0)' : undefined,
                  }}
                >
                  <Stack gap={2} align="center">
                    <Text size="xs" c="dimmed">
                      {t('tariffs.card.durationDays', { count: variant.duration_days ?? 0 })}
                    </Text>
                    <Text size="sm" fw={700}>
                      {formatMoney(variant.price, 'RUB')}
                    </Text>
                    {discountPct >= 5 && (
                      <Badge size="sm" color="green">
                        -{discountPct}%
                      </Badge>
                    )}
                  </Stack>
                </UnstyledButton>
              )
            })}
          </SimpleGrid>
        ) : (
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {t('tariffs.card.durationDays', { count: group.variants[0].duration_days ?? 0 })}
            </Text>
            <Text size="lg" fw={700}>
              {formatMoney(group.variants[0].price, 'RUB')}
            </Text>
          </Group>
        )}

        {isCurrentTrial ? (
          <Button mt="auto" fullWidth variant="default" onClick={() => onStayOnTrial?.()}>
            {t('tariffs.card.stayOnTrialButton')}
          </Button>
        ) : (
          <Button mt="auto" fullWidth onClick={() => onConnect(selected)}>
            {t('tariffs.card.connectButton')}
          </Button>
        )}
      </Stack>
    </Card>
  )
}
