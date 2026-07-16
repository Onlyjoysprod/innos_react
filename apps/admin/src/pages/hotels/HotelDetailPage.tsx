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
  IconPhoto,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { HotelFormModal } from '../../features/hotels/HotelFormModal'
import { UnitCategoryFormModal } from '../../features/unit-categories/UnitCategoryFormModal'
import { UnitFormModal } from '../../features/units/UnitFormModal'
import { useMediaList } from '../../features/uploads/api'
import { LogoUploader } from '../../features/uploads/LogoUploader'
import { MediaManager } from '../../features/uploads/MediaManager'
import { extractErrorMessage } from '../../shared/api/error'

const categoriesQueryKey = ['/api/v1/unit-categories/']
const unitsQueryKey = ['/api/v1/units/']

export function HotelDetailPage() {
  const { t } = useTranslation()
  const { hotelId } = useParams()
  const id = Number(hotelId)
  const queryClient = useQueryClient()

  const { data: hotel, isLoading } = useV1HotelsRetrieve(id)
  const { data: categoriesData, isFetching: isFetchingCategories } = useV1UnitCategoriesList({
    hotel: id,
  })
  const { data: unitsData, isFetching: isFetchingUnits } = useV1UnitsList({ hotel_id: id })
  const { data: hotelMedia } = useMediaList('hotel', id)
  const hotelLogo = hotelMedia?.find((item) => item.is_logo)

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
      title: t('categories.list.deleteTitle'),
      children: <Text size="sm">{t('categories.list.deleteConfirm', { name: category.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await categoryDestroyMutation.mutateAsync({ id: category.id })
          notifications.show({ color: 'green', message: t('categories.list.deletedMessage') })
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
      title: t('units.list.deleteTitle'),
      children: <Text size="sm">{t('units.list.deleteConfirm', { name: unit.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await unitDestroyMutation.mutateAsync({ id: unit.id })
          notifications.show({ color: 'green', message: t('units.list.deletedMessage') })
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
            {hotel.is_active ? t('common.active') : t('common.inactive')}
          </Badge>
        </Group>
        <Button variant="default" leftSection={<IconPencil size={16} />} onClick={openHotelForm}>
          {t('common.edit')}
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

      <Tabs defaultValue="media">
        <Tabs.List>
          <Tabs.Tab value="media" leftSection={<IconPhoto size={16} />}>
            {t('hotels.detail.mediaTab')}
          </Tabs.Tab>
          <Tabs.Tab value="categories" leftSection={<IconBuildingSkyscraper size={16} />}>
            {t('hotels.detail.categoriesTab')}
          </Tabs.Tab>
          <Tabs.Tab value="units" leftSection={<IconDoor size={16} />}>
            {t('hotels.detail.unitsTab')}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="media" pt="md">
          <Stack gap="lg">
            <LogoUploader parentType="hotel" parentId={id} />
            <div>
              <Text size="sm" fw={500} mb={4}>
                {t('hotels.detail.photoSectionTitle')}
              </Text>
              <MediaManager parentType="hotel" parentId={id} excludeUploadId={hotelLogo?.id} />
            </div>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="categories" pt="md">
          <Group justify="flex-end" mb="sm">
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={handleCreateCategory}>
              {t('hotels.detail.addCategoryButton')}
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
                    <Table.Th>{t('categories.list.columnName')}</Table.Th>
                    <Table.Th>{t('categories.list.columnSharedMedia')}</Table.Th>
                    <Table.Th>{t('categories.list.columnStatus')}</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {categoriesData?.results.map((category) => (
                    <Table.Tr key={category.id}>
                      <Table.Td>{category.name}</Table.Td>
                      <Table.Td>{category.use_shared_media ? t('common.yes') : t('common.no')}</Table.Td>
                      <Table.Td>
                        <Badge color={category.is_active ? 'green' : 'gray'} variant="light">
                          {category.is_active ? t('common.active') : t('common.inactive')}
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
              {t('hotels.detail.noCategories')}
            </Text>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="units" pt="md">
          <Group justify="flex-end" mb="sm">
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={handleCreateUnit}>
              {t('hotels.detail.addUnitButton')}
            </Button>
          </Group>
          <Box pos="relative">
            <LoadingOverlay visible={isFetchingUnits} zIndex={100} overlayProps={{ blur: 1 }} />
            <Table.ScrollContainer minWidth={560}>
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('units.list.columnName')}</Table.Th>
                    <Table.Th>{t('units.list.columnCategory')}</Table.Th>
                    <Table.Th>{t('units.list.columnCapacity')}</Table.Th>
                    <Table.Th>{t('units.list.columnStatus')}</Table.Th>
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
              {t('hotels.detail.noUnits')}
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
