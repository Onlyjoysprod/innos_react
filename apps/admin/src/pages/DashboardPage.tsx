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
  // См. аналогичный комментарий в AppLayout.tsx — `blockedForSuperuser` даёт
  // false, пока `me` ещё загружается (неизвестно, а не подтверждённо
  // разблокировано), поэтому запросам в рамках act-as тоже нужен
  // `Boolean(me)`, иначе они срабатывают на такт раньше.
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  // Владение состоянием здесь (а не внутри DashboardChessboard), чтобы
  // мобильная кнопка "Добавить бронирование" ниже — рядом с заголовком
  // страницы, освобождая собственную строку заголовка шахматки под
  // полноширинный переключатель месяца — могла открывать ту же модалку, что
  // и десктопная кнопка, которая по-прежнему живёт в собственном заголовке
  // DashboardChessboard.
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
