import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Loader,
  LoadingOverlay,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  useV1HotelsRetrieve,
  useV1UnitCategoriesDestroy,
  useV1UnitCategoriesList,
  useV1UnitsDestroy,
  useV1UnitsList,
  type Unit,
  type UnitCategory,
} from '@innos/api'
import {
  IconArrowLeft,
  IconBuildingSkyscraper,
  IconDoor,
  IconPencil,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { HotelFormModal } from '../../features/hotels/HotelFormModal'
import { UnitCategoryFormModal } from '../../features/unit-categories/UnitCategoryFormModal'
import { UnitFormModal } from '../../features/units/UnitFormModal'
import { extractErrorMessage } from '../../shared/api/error'

const categoriesQueryKey = ['/api/v1/unit-categories/']
const unitsQueryKey = ['/api/v1/units/']

export function HotelDetailPage() {
  const { hotelId } = useParams()
  const id = Number(hotelId)
  const queryClient = useQueryClient()

  const { data: hotel, isLoading } = useV1HotelsRetrieve(id)
  const { data: categoriesData, isFetching: isFetchingCategories } = useV1UnitCategoriesList({
    hotel: id,
  })
  const { data: unitsData, isFetching: isFetchingUnits } = useV1UnitsList({ hotel_id: id })

  const [hotelFormOpened, { open: openHotelForm, close: closeHotelForm }] = useDisclosure(false)

  const [categoryFormOpened, { open: openCategoryForm, close: closeCategoryForm }] =
    useDisclosure(false)
  const [editingCategory, setEditingCategory] = useState<UnitCategory | undefined>(undefined)
  const categoryDestroyMutation = useV1UnitCategoriesDestroy()

  const [unitFormOpened, { open: openUnitForm, close: closeUnitForm }] = useDisclosure(false)
  const [editingUnit, setEditingUnit] = useState<Unit | undefined>(undefined)
  const unitDestroyMutation = useV1UnitsDestroy()

  if (isLoading || !hotel) {
    return <Loader />
  }

  const invalidateCategories = () => queryClient.invalidateQueries({ queryKey: categoriesQueryKey })
  const invalidateUnits = () => queryClient.invalidateQueries({ queryKey: unitsQueryKey })

  const handleCreateCategory = () => {
    setEditingCategory(undefined)
    openCategoryForm()
  }
  const handleEditCategory = (category: UnitCategory) => {
    setEditingCategory(category)
    openCategoryForm()
  }
  const handleDeleteCategory = (category: UnitCategory) => {
    modals.openConfirmModal({
      title: 'Удалить категорию',
      children: <Text size="sm">Удалить категорию «{category.name}»?</Text>,
      labels: { confirm: 'Удалить', cancel: 'Отмена' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await categoryDestroyMutation.mutateAsync({ id: category.id })
          notifications.show({ color: 'green', message: 'Категория удалена' })
          invalidateCategories()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const handleCreateUnit = () => {
    setEditingUnit(undefined)
    openUnitForm()
  }
  const handleEditUnit = (unit: Unit) => {
    setEditingUnit(unit)
    openUnitForm()
  }
  const handleDeleteUnit = (unit: Unit) => {
    modals.openConfirmModal({
      title: 'Удалить единицу',
      children: <Text size="sm">Удалить «{unit.name}»?</Text>,
      labels: { confirm: 'Удалить', cancel: 'Отмена' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await unitDestroyMutation.mutateAsync({ id: unit.id })
          notifications.show({ color: 'green', message: 'Единица удалена' })
          invalidateUnits()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const categoryNameById = new Map((categoriesData?.results ?? []).map((c) => [c.id, c.name]))

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group gap="xs">
          <ActionIcon component={Link} to="/hotels" variant="subtle">
            <IconArrowLeft size={18} />
          </ActionIcon>
          <Title order={2}>{hotel.name}</Title>
          <Badge color={hotel.is_active ? 'green' : 'gray'} variant="light">
            {hotel.is_active ? 'Активен' : 'Неактивен'}
          </Badge>
        </Group>
        <Button variant="default" leftSection={<IconPencil size={16} />} onClick={openHotelForm}>
          Изменить
        </Button>
      </Group>

      <Card withBorder padding="md">
        <Text size="sm" c="dimmed">
          {hotel.city}, {hotel.country}, {hotel.address}
        </Text>
        {(hotel.phone || hotel.email) && (
          <Text size="sm" c="dimmed" mt={4}>
            {[hotel.phone, hotel.email].filter(Boolean).join(' · ')}
          </Text>
        )}
      </Card>

      <Tabs defaultValue="categories">
        <Tabs.List>
          <Tabs.Tab value="categories" leftSection={<IconBuildingSkyscraper size={16} />}>
            Категории
          </Tabs.Tab>
          <Tabs.Tab value="units" leftSection={<IconDoor size={16} />}>
            Номера
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="categories" pt="md">
          <Group justify="flex-end" mb="sm">
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={handleCreateCategory}>
              Добавить категорию
            </Button>
          </Group>
          <Box pos="relative">
            <LoadingOverlay
              visible={isFetchingCategories}
              zIndex={100}
              overlayProps={{ blur: 1 }}
            />
            <Table.ScrollContainer minWidth={560}>
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Название</Table.Th>
                    <Table.Th>Общие медиа</Table.Th>
                    <Table.Th>Статус</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {categoriesData?.results.map((category) => (
                    <Table.Tr key={category.id}>
                      <Table.Td>{category.name}</Table.Td>
                      <Table.Td>{category.use_shared_media ? 'Да' : 'Нет'}</Table.Td>
                      <Table.Td>
                        <Badge color={category.is_active ? 'green' : 'gray'} variant="light">
                          {category.is_active ? 'Активна' : 'Неактивна'}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs" justify="flex-end">
                          <ActionIcon variant="subtle" onClick={() => handleEditCategory(category)}>
                            <IconPencil size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => handleDeleteCategory(category)}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Box>
          {categoriesData?.results.length === 0 && (
            <Text c="dimmed" ta="center" mt="md">
              Категорий пока нет
            </Text>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="units" pt="md">
          <Group justify="flex-end" mb="sm">
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={handleCreateUnit}>
              Добавить номер
            </Button>
          </Group>
          <Box pos="relative">
            <LoadingOverlay visible={isFetchingUnits} zIndex={100} overlayProps={{ blur: 1 }} />
            <Table.ScrollContainer minWidth={560}>
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Название</Table.Th>
                    <Table.Th>Категория</Table.Th>
                    <Table.Th>Вместимость</Table.Th>
                    <Table.Th>Статус</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {unitsData?.results.map((unit) => (
                    <Table.Tr key={unit.id}>
                      <Table.Td>{unit.name}</Table.Td>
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
                          <ActionIcon variant="subtle" onClick={() => handleEditUnit(unit)}>
                            <IconPencil size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => handleDeleteUnit(unit)}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Box>
          {unitsData?.results.length === 0 && (
            <Text c="dimmed" ta="center" mt="md">
              Номеров пока нет
            </Text>
          )}
        </Tabs.Panel>
      </Tabs>

      <HotelFormModal opened={hotelFormOpened} onClose={closeHotelForm} hotel={hotel} />

      <UnitCategoryFormModal
        opened={categoryFormOpened}
        onClose={closeCategoryForm}
        hotelId={id}
        category={editingCategory}
        onSuccess={invalidateCategories}
      />

      <UnitFormModal
        opened={unitFormOpened}
        onClose={closeUnitForm}
        unit={editingUnit}
        defaultHotelId={id}
        onSuccess={invalidateUnits}
      />
    </Stack>
  )
}
