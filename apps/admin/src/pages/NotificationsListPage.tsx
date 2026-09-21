import { Box, Button, Group, LoadingOverlay, Pagination, Stack, Text, Title } from '@mantine/core'
import { useV1NotificationsList, useV1NotificationsMarkAllReadCreate, useV1NotificationsMarkReadCreate, type Notification } from '@innos/api'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { NotificationRow } from '../features/notifications/NotificationRow'
import { useUnreadNotificationsCount } from '../features/notifications/api'
import { notificationTargetPath } from '../features/notifications/targetPath'
import { extractErrorMessage } from '../shared/api/error'
import { QueryErrorState } from '../shared/ui/QueryErrorState'

// Соответствует дефолтному PAGE_SIZE PageNumberPagination на backend (innos/settings.py).
const PAGE_SIZE = 20

export function NotificationsListPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)

  const { data, isLoading, isFetching, isError, error, refetch } = useV1NotificationsList(
    { page },
    { query: { placeholderData: keepPreviousData } },
  )
  const unreadCount = useUnreadNotificationsCount(true)
  const markReadMutation = useV1NotificationsMarkReadCreate()
  const markAllReadMutation = useV1NotificationsMarkAllReadCreate()

  const invalidateInbox = () =>
    queryClient.invalidateQueries({
      predicate: (query) => typeof query.queryKey[0] === 'string' && query.queryKey[0].includes('/notifications/'),
    })

  const handleMarkRead = (notification: Notification) => {
    if (notification.is_read) return
    markReadMutation.mutate({ id: notification.id }, { onSuccess: invalidateInbox })
  }

  const handleViewDetails = (notification: Notification) => {
    handleMarkRead(notification)
    const path = notificationTargetPath(notification)
    if (path) navigate(path)
  }

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, { onSuccess: invalidateInbox })
  }

  const entries = data?.results ?? []
  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>{t('notificationCenter.title')}</Title>
        {unreadCount > 0 && (
          <Button variant="subtle" onClick={handleMarkAllRead} loading={markAllReadMutation.isPending}>
            {t('notificationCenter.markAllReadButton')}
          </Button>
        )}
      </Group>

      <Box pos="relative">
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && entries.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('notificationCenter.empty')}
          </Text>
        )}

        <Stack gap={0}>
          {entries.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              onMarkRead={handleMarkRead}
              onViewDetails={handleViewDetails}
            />
          ))}
        </Stack>

        {totalPages > 1 && (
          <Group justify="center" mt="md">
            <Pagination value={page} onChange={setPage} total={totalPages} />
          </Group>
        )}
      </Box>
    </Stack>
  )
}
