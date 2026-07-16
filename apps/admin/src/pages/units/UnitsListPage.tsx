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
import { useTranslation } from 'react-i18next'
import { UnitFormModal } from '../../features/units/UnitFormModal'
import { extractErrorMessage } from '../../shared/api/error'

const unitsQueryKey = ['/api/v1/units/']

export function UnitsListPage() {
  const { t } = useTranslation()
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
      title: t('units.list.deleteTitle'),
      children: <Text size="sm">{t('units.list.deleteConfirm', { name: unit.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await destroyMutation.mutateAsync({ id: unit.id })
          notifications.show({ color: 'green', message: t('units.list.deletedMessage') })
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
        <Title order={2}>{t('units.list.title')}</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
          {t('units.list.addButton')}
        </Button>
      </Group>

      <Group>
        <TextInput
          placeholder={t('units.list.searchPlaceholder')}
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            setPage(1)
          }}
          maw={320}
        />
        <Select
          placeholder={t('units.list.hotelFilterPlaceholder')}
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
                <Table.Th>{t('units.list.columnName')}</Table.Th>
                <Table.Th>{t('units.list.columnHotel')}</Table.Th>
                <Table.Th>{t('units.list.columnCategory')}</Table.Th>
                <Table.Th>{t('units.list.columnCapacity')}</Table.Th>
                <Table.Th>{t('units.list.columnStatus')}</Table.Th>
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
                        {t('units.list.standaloneLabel')}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {unit.category ? (categoryNameById.get(unit.category) ?? '—') : '—'}
                  </Table.Td>
                  <Table.Td>
                    {t('units.list.capacityFormat', {
                      adults: unit.adult_capacity,
                      children: unit.child_capacity,
                    })}
                  </Table.Td>
                  <Table.Td>
                    <Badge color={unit.is_active ? 'green' : 'gray'} variant="light">
                      {unit.is_active ? t('common.active') : t('common.inactive')}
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
            {t('units.list.empty')}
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
