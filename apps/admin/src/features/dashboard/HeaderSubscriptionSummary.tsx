import { Badge, Button, Divider, Group, Popover, Stack, Text, UnstyledButton } from '@mantine/core'
import type { DashboardStats } from '@innos/api'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { TopUpBalanceModal } from '../payments/TopUpBalanceModal'
import { formatMoney } from '../../shared/utils/currency'
import { formatDateRu, toIsoDate } from '../../shared/utils/date'

interface HeaderSubscriptionSummaryProps {
  stats: DashboardStats | undefined
}

// Триггер только для десктопа (>=sm) — Popover, показывающий
// SubscriptionSummaryDetails. На мобильном те же детали вместо этого
// рендерятся прямо внутри Menu.Dropdown аватара профиля (см. AppLayout.tsx),
// поскольку там нет места для отдельного блока в шапке.
export function HeaderSubscriptionSummary({ stats }: HeaderSubscriptionSummaryProps) {
  const { t } = useTranslation()
  // TopUpBalanceModal (открывается из SubscriptionSummaryDetails ниже)
  // рендерится порталом вне собственного DOM-поддерева этого Popover, так
  // что клик внутри неё иначе был бы воспринят как «снаружи» и закрыл бы
  // этот popover из-под пользователя — тот же паттерн приостановки
  // closeOnClickOutside-пока-открыта-дочерняя-модалка, что и у Popover в
  // BookingDetailsOverlay.tsx. zIndex тоже понижен (у Mantine по умолчанию
  // Popover на 300, выше, чем у Modal — 200).
  const [childModalOpen, setChildModalOpen] = useState(false)

  if (!stats) return null

  const { subscription, balance } = stats

  return (
    <Popover
      position="bottom-end"
      shadow="md"
      width={260}
      withArrow
      trapFocus
      closeOnClickOutside={!childModalOpen}
      zIndex={150}
    >
      <Popover.Target>
        <UnstyledButton visibleFrom="sm" style={{ cursor: 'pointer' }}>
          <Group gap={6} wrap="nowrap">
            <Badge
              size="sm"
              variant="dot"
              color={subscription.is_active ? 'green' : 'red'}
              style={{ cursor: 'pointer' }}
            >
              {subscription.tariff ?? t('dashboard.summary.noTariff')}
            </Badge>
            <Text size="sm" fw={600}>
              {formatMoney(balance, 'RUB')}
            </Text>
          </Group>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <SubscriptionSummaryDetails stats={stats} onTopUpModalStateChange={setChildModalOpen} />
      </Popover.Dropdown>
    </Popover>
  )
}

interface SubscriptionSummaryDetailsProps {
  stats: DashboardStats
  // Передаётся только из HeaderSubscriptionSummary (десктопный Popover) и
  // мобильного профильного Menu в AppLayout.tsx — обоим нужно
  // приостанавливать собственный closeOnClickOutside, пока открыта
  // TopUpBalanceModal. Опционально, поскольку больше никто не рендерит
  // этот компонент отдельно.
  onTopUpModalStateChange?: (opened: boolean) => void
}

export function SubscriptionSummaryDetails({ stats, onTopUpModalStateChange }: SubscriptionSummaryDetailsProps) {
  const { t } = useTranslation()
  const { subscription, balance } = stats
  const [topUpOpened, { open: openTopUpRaw, close: closeTopUpRaw }] = useDisclosure(false)

  const openTopUp = () => {
    openTopUpRaw()
    onTopUpModalStateChange?.(true)
  }
  const closeTopUp = () => {
    closeTopUpRaw()
    onTopUpModalStateChange?.(false)
  }

  return (
    <Stack gap={6}>
      <Group justify="space-between" wrap="nowrap">
        <Text size="sm" fw={600}>
          {subscription.tariff ?? t('dashboard.summary.noTariff')}
        </Text>
        <Badge color={subscription.is_active ? 'green' : 'red'} variant="light">
          {subscription.is_active
            ? t('dashboard.summary.subscriptionActive')
            : t('dashboard.summary.subscriptionInactive')}
        </Badge>
      </Group>
      {subscription.expires_at && (
        <Stack gap={0}>
          <Text size="xs" c="dimmed">
            {t('dashboard.summary.expiresAt', {
              date: formatDateRu(toIsoDate(new Date(subscription.expires_at))),
            })}
          </Text>
          {subscription.days_remaining != null && (
            <Text size="xs" c="dimmed">
              {t('dashboard.summary.daysRemaining', { count: subscription.days_remaining })}
            </Text>
          )}
        </Stack>
      )}
      <Badge color={subscription.auto_renew ? 'blue' : 'gray'} variant="light" style={{ alignSelf: 'flex-start' }}>
        {subscription.auto_renew ? t('dashboard.summary.autoRenewOn') : t('dashboard.summary.autoRenewOff')}
      </Badge>
      <Divider my={2} />
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {t('dashboard.summary.balanceLabel')}
        </Text>
        <Text size="sm" fw={700}>
          {formatMoney(balance, 'RUB')}
        </Text>
      </Group>
      <Stack gap={4} mt={2}>
        <Button onClick={openTopUp} variant="light" size="xs" fullWidth>
          {t('payments.balance.topUp.button')}
        </Button>
        <Button component={Link} to="/admin/tariffs" variant="light" size="xs" fullWidth>
          {t('dashboard.summary.goToTariffsButton')}
        </Button>
      </Stack>

      <TopUpBalanceModal opened={topUpOpened} onClose={closeTopUp} />
    </Stack>
  )
}
