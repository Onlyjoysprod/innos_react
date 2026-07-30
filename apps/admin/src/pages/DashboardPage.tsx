import { Stack, Tabs, Title } from '@mantine/core'
import { useV1UsersMeRetrieve } from '@innos/api'
import { IconCalendar, IconLayoutDashboard } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { DashboardChessboard } from '../features/dashboard/DashboardChessboard'
import { DashboardSummary } from '../features/dashboard/DashboardSummary'
import { NoOwnerSelectedNotice } from '../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../features/superuser/store'

export function DashboardPage() {
  const { t } = useTranslation()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId

  if (blockedForSuperuser) {
    return <NoOwnerSelectedNotice />
  }

  return (
    <Stack gap="md">
      <Title order={2}>{t('dashboard.title')}</Title>

      <Tabs defaultValue="summary">
        <Tabs.List>
          <Tabs.Tab value="summary" leftSection={<IconLayoutDashboard size={16} />}>
            {t('dashboard.tabs.summary')}
          </Tabs.Tab>
          <Tabs.Tab value="chessboard" leftSection={<IconCalendar size={16} />}>
            {t('dashboard.tabs.chessboard')}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="summary" pt="md">
          <DashboardSummary blockedForSuperuser={blockedForSuperuser} />
        </Tabs.Panel>

        <Tabs.Panel value="chessboard" pt="md">
          <DashboardChessboard me={me} blockedForSuperuser={blockedForSuperuser} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}
