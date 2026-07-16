import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  LoadingOverlay,
  Pagination,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedValue, useDisclosure } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  useV1HotelsList,
  useV1UnitCategoriesList,
  useV1UnitsDestroy,
  useV1UnitsList,
  type Unit,
} from '@innos/api'
import { IconPlus, IconSearch, IconTrash, IconPencil } from '@tabler/icons-react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { UnitFormModal } from '../../features/units/UnitFormModal'
import { extractErrorMessage } from '../../shared/api/error'

const unitsQueryKey = ['/api/v1/units/']

export function UnitsListPage() {
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [hotelFilter, setHotelFilter] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingUnit, setEditingUnit] = useState<Unit | undefined>(undefined)

  const { data: hotelsData } = useV1HotelsList({ page: 1 })
  const { data: categoriesData } = useV1UnitCategoriesList({})
  const { data, isLoading, isFetching } = useV1UnitsList(
    {
      search: debouncedSearch || undefined,
      hotel_id: hotelFilter ? Number(hotelFilter) : undefined,
      page,
    },
    { query: { placeholderData: keepPreviousData } },
  )

  const destroyMutation = useV1UnitsDestroy()

  const hotelNameById = new Map((hotelsData?.results ?? []).map((h) => [h.id, h.name]))
  const categoryNameById = new Map((categoriesData?.results ?? []).map((c) => [c.id, c.name]))
  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({
    value: String(h.id),
    label: h.name,
  }))

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: unitsQueryKey })

  const handleCreate = () => {
    setEditingUnit(undefined)
    openForm()
  }

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit)
    openForm()
  }

  const handleDelete = (unit: Unit) => {
    modals.openConfirmModal({
      title: 'Удалить единицу',
      children: <Text size="sm">Удалить «{unit.name}»? Это действие необратимо.</Text>,
      labels: { confirm: 'Удалить', cancel: 'Отмена' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await destroyMutation.mutateAsync({ id: unit.id })
          notifications.show({ color: 'green', message: 'Единица удалена' })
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
        <Title order={2}>Юниты</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
          Добавить единицу
        </Button>
      </Group>

      <Group>
        <TextInput
          placeholder="Поиск по названию..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            setPage(1)
          }}
          maw={320}
        />
        <Select
          placeholder="Все отели"
          clearable
          data={hotelOptions}
          value={hotelFilter}
          onChange={(value) => {
            setHotelFilter(value)
            setPage(1)
          }}
          maw={260}
        />
      </Group>

      <Box pos="relative">
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />
        <Table.ScrollContainer minWidth={700}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Название</Table.Th>
                <Table.Th>Отель</Table.Th>
                <Table.Th>Категория</Table.Th>
                <Table.Th>Вместимость</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data?.results.map((unit) => (
                <Table.Tr key={unit.id}>
                  <Table.Td>{unit.name}</Table.Td>
                  <Table.Td>
                    {unit.hotel ? (
                      (hotelNameById.get(unit.hotel) ?? '—')
                    ) : (
                      <Text c="dimmed" fs="italic" span>
                        Самостоятельная
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {unit.category ? (categoryNameById.get(unit.category) ?? '—') : '—'}
                  </Table.Td>
                  <Table.Td>
                    {unit.adult_capacity} взр. + {unit.child_capacity} дет.
                  </Table.Td>
                  <Table.Td>
                    <Badge color={unit.is_active ? 'green' : 'gray'} variant="light">
                      {unit.is_active ? 'Активен' : 'Неактивен'}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end">
                      <ActionIcon variant="subtle" onClick={() => handleEdit(unit)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(unit)}>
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
            Юниты не найдены
          </Text>
        )}

        {totalPages > 1 && (
          <Group justify="center">
            <Pagination value={page} onChange={setPage} total={totalPages} />
          </Group>
        )}
      </Box>

      <UnitFormModal
        opened={formOpened}
        onClose={closeForm}
        unit={editingUnit}
        onSuccess={invalidateList}
      />
    </Stack>
  )
}
