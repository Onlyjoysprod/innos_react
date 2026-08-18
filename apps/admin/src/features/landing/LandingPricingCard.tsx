import { Badge, Button, Group, Paper, SimpleGrid, Stack, Text, UnstyledButton } from '@mantine/core'
import {
  IconBuildingSkyscraper,
  IconDoor,
  IconPuzzle,
  IconReportMoney,
  IconTag,
  IconUsers,
  IconWorld,
} from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../auth/store'
import { formatMoney } from '../../shared/utils/currency'
import type { TariffPlanGroup } from '../tariffs/groupTariffsByPlan'

interface LandingPricingCardProps {
  group: TariffPlanGroup
  highlighted?: boolean
}

export function LandingPricingCard({ group, highlighted = false }: LandingPricingCardProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const [selectedId, setSelectedId] = useState(group.variants[0].id)
  const selected = group.variants.find((variant) => variant.id === selectedId) ?? group.variants[0]
  const hasMultipleVariants = group.variants.length > 1

  const limitLines = [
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
  ].filter((limit) => limit.value != null)

  const handleBuyClick = () => {
    // Already signed in -> straight to the purchase modal in the app;
    // anonymous -> registration, with the pick carried over via query param
    // (see pendingTariffStorage — the form remembers it client-side and the
    // welcome prompt offers it again right after first login).
    if (isAuthenticated) {
      navigate(`/admin/tariffs?tariff=${selected.id}`)
    } else {
      navigate(`/register?tariff=${selected.id}`)
    }
  }

  return (
    <Paper
      radius="lg"
      p="xl"
      withBorder={!highlighted}
      className={`landing-pricing-card${highlighted ? ' landing-pricing-card-highlighted' : ''}`}
      style={{
        position: 'relative',
        background: highlighted
          ? 'linear-gradient(135deg, var(--mantine-color-accent-6), var(--mantine-color-blue-8))'
          : 'var(--mantine-color-body)',
        color: highlighted ? 'white' : undefined,
        boxShadow: highlighted ? '0 24px 48px rgba(0, 100, 102, 0.25)' : '0 4px 16px rgba(0, 0, 0, 0.04)',
        zIndex: highlighted ? 1 : 0,
      }}
    >
      {highlighted && (
        <Badge
          size="lg"
          radius="sm"
          variant="white"
          color="accent"
          style={{ position: 'absolute', top: -14, left: 24 }}
        >
          {t('landing.pricing.popularBadge')}
        </Badge>
      )}

      <Stack gap={4}>
        <Text fw={800} size="xl">
          {group.plan.name}
        </Text>
        {group.plan.description && (
          <Text size="sm" opacity={0.75}>
            {group.plan.description}
          </Text>
        )}
      </Stack>

      <Group align="baseline" gap={6} mt="lg">
        <Text fw={900} fz={38} lh={1}>
          {formatMoney(selected.price, 'RUB')}
        </Text>
        <Text size="sm" opacity={0.75}>
          {t('tariffs.card.durationDays', { count: selected.duration_days ?? 0 })}
        </Text>
      </Group>

      {hasMultipleVariants && (
        <SimpleGrid cols={group.variants.length} spacing={6} mt="sm">
          {group.variants.map((variant) => {
            const isSelected = variant.id === selectedId
            return (
              <UnstyledButton
                key={variant.id}
                onClick={() => setSelectedId(variant.id)}
                p={6}
                style={{
                  borderRadius: 'var(--mantine-radius-sm)',
                  textAlign: 'center',
                  border: `1.5px solid ${
                    isSelected ? (highlighted ? 'white' : 'var(--mantine-color-accent-6)') : 'rgba(128,128,128,0.3)'
                  }`,
                  backgroundColor: isSelected ? 'rgba(255,255,255,0.15)' : undefined,
                }}
              >
                <Text size="xs" fw={600}>
                  {t('tariffs.card.durationDays', { count: variant.duration_days ?? 0 })}
                </Text>
              </UnstyledButton>
            )
          })}
        </SimpleGrid>
      )}

      <Stack gap={8} mt="lg">
        {limitLines.map((limit) => (
          <Group key={limit.key} gap={8} wrap="nowrap">
            <limit.icon size={16} style={{ flexShrink: 0, opacity: 0.85 }} />
            <Text size="sm">{t('tariffs.card.limitLine', { label: limit.label, count: limit.value })}</Text>
          </Group>
        ))}
      </Stack>

      <Button
        size="md"
        radius="xl"
        fullWidth
        mt="xl"
        variant={highlighted ? 'white' : 'gradient'}
        gradient={{ from: 'accent.6', to: 'blue.7', deg: 120 }}
        c={highlighted ? 'accent.7' : undefined}
        onClick={handleBuyClick}
        className="landing-hover-lift"
      >
        {t('landing.pricing.buyButton')}
      </Button>
    </Paper>
  )
}
