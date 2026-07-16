import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  LoadingOverlay,
  Pagination,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedValue, useDisclosure } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useV1HotelsDestroy, useV1HotelsList, type Hotel } from '@innos/api'
import { IconPencil, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { HotelFormModal } from '../../features/hotels/HotelFormModal'
import { extractErrorMessage } from '../../shared/api/error'

const hotelsQueryKey = ['/api/v1/hotels/']

export function HotelsListPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const propertyTypeLabels: Record<string, string> = {
    hotel: t('hotels.form.propertyType.hotel'),
    hostel: t('hotels.form.propertyType.hostel'),
    guesthouse: t('hotels.form.propertyType.guesthouse'),
    'apart-hotel': t('hotels.form.propertyType.apartHotel'),
    other: t('hotels.form.propertyType.other'),
  }

  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [page, setPage] = useState(1)

  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingHotel, setEditingHotel] = useState<Hotel | undefined>(undefined)

  const { data, isLoading, isFetching } = useV1HotelsList(
    { search: debouncedSearch || undefined, page },
    { query: { placeholderData: keepPreviousData } },
  )

  const destroyMutation = useV1HotelsDestroy()

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: hotelsQueryKey })

  const handleCreate = () => {
    setEditingHotel(undefined)
    openForm()
  }

  const handleEdit = (hotel: Hotel) => {
    setEditingHotel(hotel)
    openForm()
  }

  const handleDelete = (hotel: Hotel) => {
    modals.openConfirmModal({
      title: t('hotels.list.deleteTitle'),
      children: <Text size="sm">{t('hotels.list.deleteConfirm', { name: hotel.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await destroyMutation.mutateAsync({ id: hotel.id })
          notifications.show({ color: 'green', message: t('hotels.list.deletedMessage') })
          invalidateList()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>{t('nav.hotels')}</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
          {t('hotels.list.addButton')}
        </Button>
      </Group>

      <TextInput
        placeholder={t('hotels.list.searchPlaceholder')}
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(event) => {
          setSearch(event.currentTarget.value)
          setPage(1)
        }}
        maw={400}
      />

      <Box pos="relative">
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('hotels.list.columnName')}</Table.Th>
                <Table.Th>{t('hotels.list.columnType')}</Table.Th>
                <Table.Th>{t('hotels.list.columnLocation')}</Table.Th>
                <Table.Th>{t('hotels.list.columnStars')}</Table.Th>
                <Table.Th>{t('hotels.list.columnStatus')}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data?.results.map((hotel) => (
                <Table.Tr
                  key={hotel.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/hotels/${hotel.id}`)}
                >
                  <Table.Td>{hotel.name}</Table.Td>
                  <Table.Td>{propertyTypeLabels[hotel.property_type ?? 'hotel']}</Table.Td>
                  <Table.Td>
                    {hotel.city}, {hotel.country}
                  </Table.Td>
                  <Table.Td>{hotel.star_rating ?? '—'}</Table.Td>
                  <Table.Td>
                    <Badge color={hotel.is_active ? 'green' : 'gray'} variant="light">
                      {hotel.is_active ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </Table.Td>
                  <Table.Td onClick={(event) => event.stopPropagation()}>
                    <Group gap="xs" justify="flex-end">
                      <ActionIcon variant="subtle" onClick={() => handleEdit(hotel)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(hotel)}>
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>

        {!isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('hotels.list.empty')}
          </Text>
        )}

        {totalPages > 1 && (
          <Group justify="center">
            <Pagination value={page} onChange={setPage} total={totalPages} />
          </Group>
        )}
      </Box>

      <HotelFormModal
        opened={formOpened}
        onClose={closeForm}
        hotel={editingHotel}
        onSuccess={invalidateList}
      />
    </Stack>
  )
}
