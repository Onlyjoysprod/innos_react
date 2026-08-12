import { ActionIcon, Button, Group, Popover, ScrollArea, Stack, Text } from '@mantine/core'
import { IconHistory } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTimeRu } from '../utils/date'
import { useNotificationHistoryStore } from './notificationHistoryStore'

const DOT_COLORS: Record<string, string> = {
  red: 'var(--mantine-color-red-6)',
  green: 'var(--mantine-color-green-6)',
  yellow: 'var(--mantine-color-yellow-6)',
  orange: 'var(--mantine-color-orange-6)',
  blue: 'var(--mantine-color-blue-6)',
}

export function NotificationHistoryButton() {
  const { t } = useTranslation()
  const entries = useNotificationHistoryStore((state) => state.entries)
  const pulseToken = useNotificationHistoryStore((state) => state.pulseToken)
  const clear = useNotificationHistoryStore((state) => state.clear)
  const [opened, setOpened] = useState(false)
  const [pulsing, setPulsing] = useState(false)
  const prevPulseToken = useRef(pulseToken)

  useEffect(() => {
    if (pulseToken === prevPulseToken.current) return
    prevPulseToken.current = pulseToken
    setPulsing(true)
    const timeout = setTimeout(() => setPulsing(false), 500)
    return () => clearTimeout(timeout)
  }, [pulseToken])

  return (
    <Popover position="bottom-end" shadow="md" width={320} opened={opened} onChange={setOpened}>
      <Popover.Target>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          aria-label={t('notificationHistory.title')}
          onClick={() => setOpened((value) => !value)}
          className={pulsing ? 'notification-bell-pulse' : undefined}
        >
          <IconHistory size={18} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <Group justify="space-between" px="sm" py="xs">
          <Text fw={600} size="sm">
            {t('notificationHistory.title')}
          </Text>
          {entries.length > 0 && (
            <Button variant="subtle" size="compact-xs" onClick={clear}>
              {t('notificationHistory.clearButton')}
            </Button>
          )}
        </Group>

        {entries.length === 0 ? (
          <Text c="dimmed" size="sm" px="sm" pb="sm">
            {t('notificationHistory.empty')}
          </Text>
        ) : (
          <ScrollArea.Autosize mah={360}>
            <Stack gap={0}>
              {entries.map((entry) => (
                <Group
                  key={entry.id}
                  wrap="nowrap"
                  align="flex-start"
                  gap="xs"
                  px="sm"
                  py="xs"
                  style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      marginTop: 6,
                      flexShrink: 0,
                      backgroundColor: DOT_COLORS[entry.color ?? ''] ?? 'var(--mantine-color-gray-5)',
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    {entry.title && (
                      <Text size="sm" fw={500}>
                        {entry.title}
                      </Text>
                    )}
                    <Text size="sm">{entry.message}</Text>
                    <Text size="xs" c="dimmed">
                      {formatDateTimeRu(new Date(entry.createdAt).toISOString())}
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
