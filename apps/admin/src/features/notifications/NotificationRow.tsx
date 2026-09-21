import { ActionIcon, Group, Text, Tooltip } from '@mantine/core'
import type { Notification } from '@innos/api'
import { IconArrowUpRight, IconCheck } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { formatDateTimeRu } from '../../shared/utils/date'
import { notificationTargetPath } from './targetPath'

interface NotificationRowProps {
  notification: Notification
  compact?: boolean
  onMarkRead: (notification: Notification) => void
  onViewDetails: (notification: Notification) => void
}

// Общий компонент для popover-колокольчика (NotificationCenterButton) и
// полного списка /admin/notifications — действия показываются только при
// наведении (className, см. .notification-row/-actions в index.css, обычный
// :hover нельзя задать инлайново).
export function NotificationRow({ notification, compact, onMarkRead, onViewDetails }: NotificationRowProps) {
  const { t } = useTranslation()
  const hasTarget = notificationTargetPath(notification) != null

  return (
    <Group
      wrap="nowrap"
      align="flex-start"
      gap={compact ? 'xs' : 'sm'}
      px={compact ? 'sm' : undefined}
      py={compact ? 'xs' : 'sm'}
      className="notification-row"
      style={{
        borderBottom: '1px solid var(--mantine-color-default-border)',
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
          backgroundColor: notification.is_read ? 'var(--mantine-color-gray-4)' : 'var(--mantine-color-accent-6)',
        }}
      />
      <div style={{ minWidth: 0, flex: 1 }}>
        <Text size={compact ? 'sm' : 'sm'} fw={notification.is_read ? 400 : 600}>
          {notification.title}
        </Text>
        {notification.body && (
          <Text size={compact ? 'xs' : 'sm'} c="dimmed">
            {notification.body}
          </Text>
        )}
        <Text size="xs" c="dimmed" mt={compact ? 0 : 2}>
          {formatDateTimeRu(notification.created_at)}
        </Text>
      </div>

      <Group gap={4} wrap="nowrap" className="notification-row-actions">
        {!notification.is_read && (
          <Tooltip label={t('notificationCenter.markReadButton')}>
            <ActionIcon variant="subtle" size="sm" onClick={() => onMarkRead(notification)}>
              <IconCheck size={14} />
            </ActionIcon>
          </Tooltip>
        )}
        {hasTarget && (
          <Tooltip label={t('notificationCenter.viewDetailsButton')}>
            <ActionIcon variant="subtle" size="sm" onClick={() => onViewDetails(notification)}>
              <IconArrowUpRight size={14} />
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
    </Group>
  )
}
