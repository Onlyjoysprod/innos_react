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
import { useNavigate } from 'react-router'
import { HotelFormModal } from '../../features/hotels/HotelFormModal'
import { extractErrorMessage } from '../../shared/api/error'

const propertyTypeLabels: Record<string, string> = {
  hotel: 'Отель',
  hostel: 'Хостел',
  guesthouse: 'Гостевой дом',
  'apart-hotel': 'Апарт-отель',
  other: 'Другое',
}

const hotelsQueryKey = ['/api/v1/hotels/']

export function HotelsListPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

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
      title: 'Удалить отель',
      children: (
        <Text size="sm">
          Удалить «{hotel.name}»? Это действие необратимо и удалит все связанные номера и категории.
        </Text>
      ),
      labels: { confirm: 'Удалить', cancel: 'Отмена' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await destroyMutation.mutateAsync({ id: hotel.id })
          notifications.show({ color: 'green', message: 'Отель удалён' })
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
        <Title order={2}>Отели</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
          Добавить отель
        </Button>
      </Group>

      <TextInput
        placeholder="Поиск по названию, городу, стране..."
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
                <Table.Th>Название</Table.Th>
                <Table.Th>Тип</Table.Th>
                <Table.Th>Город, страна</Table.Th>
                <Table.Th>Звёзды</Table.Th>
                <Table.Th>Статус</Table.Th>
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
                      {hotel.is_active ? 'Активен' : 'Неактивен'}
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
            Отели не найдены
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
