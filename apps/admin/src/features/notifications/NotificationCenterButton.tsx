import { ActionIcon, Button, Divider, Group, Indicator, Popover, ScrollArea, Stack, Text } from '@mantine/core'
import { useV1NotificationsList, useV1NotificationsMarkAllReadCreate, useV1NotificationsMarkReadCreate, type Notification } from '@innos/api'
import { IconBell } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { NotificationRow } from './NotificationRow'
import { useUnreadNotificationsCount } from './api'
import { notificationTargetPath } from './targetPath'
import { useNotificationsSocket } from './useNotificationsSocket'

interface NotificationCenterButtonProps {
  enabled: boolean
}

export function NotificationCenterButton({ enabled }: NotificationCenterButtonProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [opened, setOpened] = useState(false)

  useNotificationsSocket(enabled)
  const unreadCount = useUnreadNotificationsCount(enabled)
  const { data } = useV1NotificationsList({ page: 1 }, { query: { enabled } })
  const markReadMutation = useV1NotificationsMarkReadCreate()
  const markAllReadMutation = useV1NotificationsMarkAllReadCreate()

  const invalidateInbox = () =>
    queryClient.invalidateQueries({
      predicate: (query) =>
        typeof query.queryKey[0] === 'string' && query.queryKey[0].includes('/notifications/'),
    })

  const handleMarkRead = (notification: Notification) => {
    if (notification.is_read) return
    markReadMutation.mutate({ id: notification.id }, { onSuccess: invalidateInbox })
  }

  const handleViewDetails = (notification: Notification) => {
    handleMarkRead(notification)
    setOpened(false)
    const path = notificationTargetPath(notification)
    if (path) navigate(path)
  }

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, { onSuccess: invalidateInbox })
  }

  const handleViewAll = () => {
    setOpened(false)
    navigate('/admin/notifications')
  }

  if (!enabled) return null

  const entries = data?.results ?? []

  return (
    <Popover position="bottom-end" shadow="md" width={340} opened={opened} onChange={setOpened}>
      <Popover.Target>
        <Indicator label={unreadCount > 99 ? '99+' : unreadCount} size={16} disabled={unreadCount === 0}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label={t('notificationCenter.title')}
            onClick={() => setOpened((value) => !value)}
          >
            <IconBell size={18} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <Group justify="space-between" px="sm" py="xs">
          <Text fw={600} size="sm">
            {t('notificationCenter.title')}
          </Text>
          {unreadCount > 0 && (
            <Button variant="subtle" size="compact-xs" onClick={handleMarkAllRead}>
              {t('notificationCenter.markAllReadButton')}
            </Button>
          )}
        </Group>

        {entries.length === 0 ? (
          <Text c="dimmed" size="sm" px="sm" pb="sm">
            {t('notificationCenter.empty')}
          </Text>
        ) : (
          <ScrollArea.Autosize mah={400}>
            <Stack gap={0}>
              {entries.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  compact
                  onMarkRead={handleMarkRead}
                  onViewDetails={handleViewDetails}
                />
              ))}
            </Stack>
          </ScrollArea.Autosize>
        )}

        <Divider />
        <Button variant="subtle" fullWidth size="compact-sm" onClick={handleViewAll}>
          {t('notificationCenter.viewAllButton')}
        </Button>
      </Popover.Dropdown>
    </Popover>
  )
}
