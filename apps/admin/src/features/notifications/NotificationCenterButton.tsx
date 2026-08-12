import { ActionIcon, Button, Group, Indicator, Popover, ScrollArea, Stack, Text } from '@mantine/core'
import {
  CategoryEnum,
  EventTypeEnum,
  useV1NotificationsList,
  useV1NotificationsMarkAllReadCreate,
  useV1NotificationsMarkReadCreate,
  type Notification,
} from '@innos/api'
import { IconBell } from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { formatDateTimeRu } from '../../shared/utils/date'
import { useUnreadNotificationsCount } from './api'
import { useNotificationsSocket } from './useNotificationsSocket'

function targetPath(notification: Notification): string {
  if (notification.category === CategoryEnum.booking) return '/admin/bookings'
  if (notification.category === CategoryEnum.payment) return '/admin/payments'
  if (notification.event_type === EventTypeEnum.subscription_payment_received) return '/admin/payments'
  return '/admin/tariffs'
}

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

  const handleEntryClick = (notification: Notification) => {
    setOpened(false)
    if (!notification.is_read) {
      markReadMutation.mutate({ id: notification.id }, { onSuccess: invalidateInbox })
    }
    navigate(targetPath(notification))
  }

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, { onSuccess: invalidateInbox })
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
                <Group
                  key={notification.id}
                  wrap="nowrap"
                  align="flex-start"
                  gap="xs"
                  px="sm"
                  py="xs"
                  onClick={() => handleEntryClick(notification)}
                  style={{
                    borderTop: '1px solid var(--mantine-color-default-border)',
                    cursor: 'pointer',
                    backgroundColor: notification.is_read ? undefined : 'var(--mantine-color-accent-0)',
                  }}
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      marginTop: 6,
                      flexShrink: 0,
                      backgroundColor: notification.is_read
                        ? 'var(--mantine-color-gray-4)'
                        : 'var(--mantine-color-accent-6)',
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <Text size="sm" fw={notification.is_read ? 400 : 600}>
                      {notification.title}
                    </Text>
                    {notification.body && (
                      <Text size="xs" c="dimmed">
                        {notification.body}
                      </Text>
                    )}
                    <Text size="xs" c="dimmed">
                      {formatDateTimeRu(notification.created_at)}
                    </Text>
                  </div>
                </Group>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        )}
      </Popover.Dropdown>
    </Popover>
  )
}
