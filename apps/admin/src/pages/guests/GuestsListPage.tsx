import { ActionIcon, Box, Button, Card, Group, LoadingOverlay, Pagination, Stack, Text, TextInput, Title } from '@mantine/core'
import { useDebouncedValue, useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { type Guest } from '@innos/api'
import { IconPencil, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDeleteGuest, useGuestsList } from '../../features/guests/api'
import { GuestFormModal } from '../../features/guests/GuestFormModal'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'

const gridColumns = '1.6fr 1.6fr 1.2fr 1.2fr 76px'

export function GuestsListPage() {
  const { t } = useTranslation()

  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [page, setPage] = useState(1)
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingGuest, setEditingGuest] = useState<Guest | undefined>(undefined)
  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGuestsList(
    { search: debouncedSearch || undefined, page },
    { query: { placeholderData: keepPreviousData } },
  )

  const deleteMutation = useDeleteGuest()

  const handleCreate = () => {
    setEditingGuest(undefined)
    openForm()
  }

  const handleEdit = (guest: Guest) => {
    setEditingGuest(guest)
    openForm()
  }

  const handleDelete = (guest: Guest) => {
    modals.openConfirmModal({
      title: t('guests.list.deleteTitle'),
      children: <Text size="sm">{t('guests.list.deleteConfirm', { name: guest.full_name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync({ id: guest.id })
          notifications.show({ color: 'green', message: t('guests.list.deletedMessage') })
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
        <Stack gap="sm" pt="md" pb="sm">
          <Group justify="space-between">
            <Title order={2}>{t('guests.list.title')}</Title>
            <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
              {t('guests.list.addButton')}
            </Button>
          </Group>
          <TextInput
            placeholder={t('guests.list.searchPlaceholder')}
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value)
              setPage(1)
            }}
            maw={320}
          />
        </Stack>
      </Box>

      <Box pos="relative">
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {/* Десктоп/планшет: grid-"таблица" с прилипающей строкой заголовка */}
        <Box visibleFrom="sm">
          <Box style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}>
            <Text fw={600} size="sm">{t('guests.list.columnName')}</Text>
            <Text fw={600} size="sm">{t('guests.list.columnEmail')}</Text>
            <Text fw={600} size="sm">{t('guests.list.columnPhone')}</Text>
            <Text fw={600} size="sm">{t('guests.list.columnCitizenship')}</Text>
            <div />
          </Box>
          {data?.results.map((guest) => (
            <Box
              key={guest.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
            >
              <Text size="sm">{guest.full_name}</Text>
              <Text size="sm">{guest.email}</Text>
              <Text size="sm">{guest.phone}</Text>
              <Text size="sm">{guest.citizenship || '—'}</Text>
              <Group gap="xs" justify="flex-end">
                <ActionIcon variant="subtle" onClick={() => handleEdit(guest)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(guest)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Box>
          ))}
        </Box>

        {/* Мобильный: список карточек вместо тесной/скроллящейся таблицы */}
        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((guest) => (
            <Card key={guest.id} withBorder padding="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Text fw={500} size="sm">{guest.full_name}</Text>
                  <Text size="xs" c="dimmed">{guest.email}</Text>
                  <Text size="xs" c="dimmed">{guest.phone}</Text>
                </div>
              </Group>
              <Group gap="xs" justify="flex-end" mt="xs">
                <ActionIcon variant="subtle" onClick={() => handleEdit(guest)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(guest)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('guests.list.empty')}
          </Text>
        )}

        {totalPages > 1 && (
          <Group justify="center" mt="md">
            <Pagination value={page} onChange={setPage} total={totalPages} />
          </Group>
        )}
      </Box>

      <GuestFormModal opened={formOpened} onClose={closeForm} guest={editingGuest} />
    </Stack>
  )
}
