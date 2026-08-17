import { Button, Group, Stack, Tabs, Title } from '@mantine/core'
import { useV1UsersMeRetrieve } from '@innos/api'
import { IconCalendar, IconLayoutDashboard, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { DashboardChessboard } from '../features/dashboard/DashboardChessboard'
import { DashboardSummary } from '../features/dashboard/DashboardSummary'
import { NoOwnerSelectedNotice } from '../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../features/superuser/store'

const CHESSBOARD_PATH = '/admin/dashboard/chessboard'

export function DashboardPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // See the matching comment in AppLayout.tsx — `blockedForSuperuser` reads
  // false while `me` is still loading (unknown, not confirmed unblocked), so
  // act-as-scoped queries need `Boolean(me)` too or they fire one beat early.
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  // Owned here (not inside DashboardChessboard) so the mobile "Добавить
  // бронирование" button below — next to the page title, freeing up the
  // chessboard's own header row for a full-width month switcher — can open
  // the same modal as the desktop button that still lives in
  // DashboardChessboard's own header.
  const [bookingModalOpened, setBookingModalOpened] = useState(false)

  if (blockedForSuperuser) {
    return <NoOwnerSelectedNotice />
  }

  const activeTab = location.pathname === CHESSBOARD_PATH ? 'chessboard' : 'summary'

  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="nowrap">
        <Title order={2}>{t('dashboard.title')}</Title>
        {activeTab === 'chessboard' && (
          <Button
            hiddenFrom="sm"
            size="xs"
            leftSection={<IconPlus size={14} />}
            onClick={() => setBookingModalOpened(true)}
          >
            {t('bookings.addBookingButton')}
          </Button>
        )}
      </Group>

      <Tabs value={activeTab} onChange={(value) => navigate(value === 'chessboard' ? CHESSBOARD_PATH : '/admin')}>
        <Tabs.List>
          <Tabs.Tab value="summary" leftSection={<IconLayoutDashboard size={16} />}>
            {t('dashboard.tabs.summary')}
          </Tabs.Tab>
          <Tabs.Tab value="chessboard" leftSection={<IconCalendar size={16} />}>
            {t('dashboard.tabs.chessboard')}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="summary" pt="md">
          <DashboardSummary queriesEnabled={queriesEnabled} />
        </Tabs.Panel>

        <Tabs.Panel value="chessboard" pt="md">
          <DashboardChessboard
            me={me}
            queriesEnabled={queriesEnabled}
            bookingModalOpened={bookingModalOpened}
            onBookingModalOpenedChange={setBookingModalOpened}
          />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}
