import { ActionIcon, Badge, Box, Button, Card, Group, LoadingOverlay, Pagination, Stack, Text, Title } from '@mantine/core'
import { useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { useV1UsersMeRetrieve, type Staff } from '@innos/api'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDeleteStaff, useStaffList } from '../../features/staff/api'
import { StaffFormModal } from '../../features/staff/StaffFormModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'

const gridColumns = '1.5fr 1.6fr 1.2fr 1fr 76px'

function staffName(staff: Staff): string {
  const fullName = [staff.first_name, staff.last_name].filter(Boolean).join(' ')
  return fullName || staff.username
}

export function StaffListPage() {
  const { t } = useTranslation()

  const [page, setPage] = useState(1)
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingStaff, setEditingStaff] = useState<Staff | undefined>(undefined)
  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` возвращает false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам, зависящим от act-as, тоже нужен `Boolean(me)`,
  // иначе суперпользователь без выбранного владельца отправляет их на мгновение раньше
  // и получает 400 «X-Act-As-User header required».
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useStaffList({ page }, { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } })

  const currentPlan = useCurrentTariffPlan()

  const deleteMutation = useDeleteStaff()

  const handleCreate = () => {
    setEditingStaff(undefined)
    openForm()
  }

  const handleEdit = (staff: Staff) => {
    setEditingStaff(staff)
    openForm()
  }

  const handleDelete = (staff: Staff) => {
    modals.openConfirmModal({
      title: t('staff.list.deleteTitle'),
      children: <Text size="sm">{t('staff.list.deleteConfirm', { name: staffName(staff) })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync({ id: staff.id })
          notifications.show({ color: 'green', message: t('staff.list.deletedMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  return (
    <Stack gap="md">
      <Box
        ref={toolbarRef}
        style={{
          position: 'sticky',
          top: 'var(--app-shell-header-height)',
          zIndex: 10,
          backgroundColor: 'var(--mantine-color-body)',
          borderBottom: '1px solid var(--mantine-color-default-border)',
        }}
      >
        <Group justify="space-between" pt="md" pb="sm">
          <Group gap="sm">
            <Title order={2}>{t('staff.list.title')}</Title>
            <TariffUsageBadge
              label={t('tariffs.card.maxManagers')}
              current={data?.count}
              limit={currentPlan?.max_managers}
            />
          </Group>
          <Button leftSection={<IconPlus size={16} />} onClick={handleCreate} disabled={blockedForSuperuser}>
            {t('staff.list.addButton')}
          </Button>
        </Group>
      </Box>

      <Box pos="relative">
        {blockedForSuperuser && <NoOwnerSelectedNotice />}

        {!blockedForSuperuser && (
          <>
            <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

            {/* Десктоп/планшет: grid-«таблица» с прилипающей строкой заголовка */}
            <Box visibleFrom="sm">
              <Box style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}>
                <Text fw={600} size="sm">{t('staff.list.columnName')}</Text>
                <Text fw={600} size="sm">{t('staff.list.columnEmail')}</Text>
                <Text fw={600} size="sm">{t('staff.list.columnPhone')}</Text>
                <Text fw={600} size="sm">{t('staff.list.columnAccess')}</Text>
                <div />
              </Box>
              {data?.results.map((staff) => (
                <Box
                  key={staff.id}
                  className="list-grid-row"
                  style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
                >
                  <div>
                    <Text size="sm">{staffName(staff)}</Text>
                    <Text size="xs" c="dimmed">{staff.username}</Text>
                  </div>
                  <Text size="sm">{staff.email}</Text>
                  <Text size="sm">{staff.phone || '—'}</Text>
                  <Badge
                    color={staff.restrict_to_assigned_locations ? 'orange' : 'green'}
                    variant="light"
                    style={{ justifySelf: 'start' }}
                  >
                    {staff.restrict_to_assigned_locations
                      ? t('staff.list.accessRestricted')
                      : t('staff.list.accessFull')}
                  </Badge>
                  <Group gap="xs" justify="flex-end">
                    <ActionIcon variant="subtle" onClick={() => handleEdit(staff)}>
                      <IconPencil size={16} />
                    </ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(staff)}>
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                </Box>
              ))}
            </Box>

            {/* Мобильные: список карточек вместо тесной/прокручиваемой таблицы */}
            <Stack gap="xs" hiddenFrom="sm">
              {data?.results.map((staff) => (
                <Card key={staff.id} withBorder padding="sm">
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <div>
                      <Text fw={500} size="sm">{staffName(staff)}</Text>
                      <Text size="xs" c="dimmed">{staff.email}</Text>
                      <Text size="xs" c="dimmed">{staff.phone || '—'}</Text>
                    </div>
                    <Badge color={staff.restrict_to_assigned_locations ? 'orange' : 'green'} variant="light">
                      {staff.restrict_to_assigned_locations
                        ? t('staff.list.accessRestricted')
                        : t('staff.list.accessFull')}
                    </Badge>
                  </Group>
                  <Group gap="xs" justify="flex-end" mt="xs">
                    <ActionIcon variant="subtle" onClick={() => handleEdit(staff)}>
                      <IconPencil size={16} />
                    </ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(staff)}>
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                </Card>
              ))}
            </Stack>

            {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

            {!isError && !isLoading && data?.results.length === 0 && (
              <Text c="dimmed" ta="center" mt="md">
                {t('staff.list.empty')}
              </Text>
            )}

            {totalPages > 1 && (
              <Group justify="center" mt="md">
                <Pagination value={page} onChange={setPage} total={totalPages} />
              </Group>
            )}
          </>
        )}
      </Box>

      <StaffFormModal opened={formOpened} onClose={closeForm} staff={editingStaff} />
    </Stack>
  )
}
