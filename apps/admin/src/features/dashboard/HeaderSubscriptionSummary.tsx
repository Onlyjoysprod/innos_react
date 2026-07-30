import { Badge, Divider, Group, Popover, Stack, Text, UnstyledButton } from '@mantine/core'
import { useV1DashboardStatsRetrieve } from '@innos/api'
import { useTranslation } from 'react-i18next'
import { formatMoney } from '../../shared/utils/currency'
import { formatDateRu, toIsoDate } from '../../shared/utils/date'

interface HeaderSubscriptionSummaryProps {
  blockedForSuperuser: boolean
}

export function HeaderSubscriptionSummary({ blockedForSuperuser }: HeaderSubscriptionSummaryProps) {
  const { t } = useTranslation()
  const { data: stats } = useV1DashboardStatsRetrieve(undefined, {
    query: { enabled: !blockedForSuperuser },
  })

  if (!stats) return null

  const { subscription, balance } = stats

  return (
    <Popover position="bottom-end" shadow="md" width={260} withArrow>
      <Popover.Target>
        <UnstyledButton visibleFrom="sm">
          <Group gap={6} wrap="nowrap">
            <Badge size="sm" variant="dot" color={subscription.is_active ? 'green' : 'red'}>
              {subscription.tariff ?? t('dashboard.summary.noTariff')}
            </Badge>
            <Text size="sm" fw={600}>
              {formatMoney(balance, 'RUB')}
            </Text>
          </Group>
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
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
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}
