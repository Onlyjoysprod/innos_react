import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Loader,
  LoadingOverlay,
  Pagination,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import {
  useV1HotelsRetrieve,
  useV1UnitCategoriesDestroy,
  useV1UnitCategoriesList,
  useV1UnitsList,
  type Unit,
  type UnitCategory,
} from '@innos/api'
import {
  IconArchive,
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
import { useSetUnitActive } from '../../features/units/api'
import { UnitFormModal } from '../../features/units/UnitFormModal'
import { useMediaList } from '../../features/uploads/api'
import { LogoUploader } from '../../features/uploads/LogoUploader'
import { MediaManager } from '../../features/uploads/MediaManager'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'

const categoriesQueryKey = ['/api/v1/unit-categories/']
const unitsQueryKey = ['/api/v1/units/']
const categoriesGridColumns = '2fr 1.3fr 110px 76px'
const unitsGridColumns = '2fr 1.3fr 1fr 110px 76px'

export function HotelDetailPage() {
  const { t } = useTranslation()
  const { hotelId } = useParams()
  const id = Number(hotelId)
  const queryClient = useQueryClient()

  const { data: hotel, isLoading } = useV1HotelsRetrieve(id)
  const [categoryPage, setCategoryPage] = useState(1)
  const {
    data: categoriesData,
    isFetching: isFetchingCategories,
    isError: isCategoriesError,
    error: categoriesError,
    refetch: refetchCategories,
  } = useV1UnitCategoriesList({
    hotel: id,
    page: categoryPage,
  })
  const [unitPage, setUnitPage] = useState(1)
  const {
    data: unitsData,
    isFetching: isFetchingUnits,
    isError: isUnitsError,
    error: unitsError,
    refetch: refetchUnits,
  } = useV1UnitsList({
    hotel_id: id,
    page: unitPage,
  })
  const categoryTotalPages = categoriesData ? Math.ceil(categoriesData.count / 20) : 0
  const unitTotalPages = unitsData ? Math.ceil(unitsData.count / 20) : 0
  const { data: hotelMedia } = useMediaList('hotel', id)
  const hotelLogo = hotelMedia?.find((item) => item.is_logo)

  const [hotelFormOpened, { open: openHotelForm, close: closeHotelForm }] = useDisclosure(false)

  const [categoryFormOpened, { open: openCategoryForm, close: closeCategoryForm }] =
    useDisclosure(false)
  const [editingCategory, setEditingCategory] = useState<UnitCategory | undefined>(undefined)
  const categoryDestroyMutation = useV1UnitCategoriesDestroy()

  const [unitFormOpened, { open: openUnitForm, close: closeUnitForm }] = useDisclosure(false)
  const [editingUnit, setEditingUnit] = useState<Unit | undefined>(undefined)
  const setUnitActiveMutation = useSetUnitActive()

  const { ref: tabsListRef, height: tabsListHeight } = useElementSize()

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
  const handleArchiveUnit = (unit: Unit) => {
    modals.openConfirmModal({
      title: t('units.list.archiveTitle'),
      children: <Text size="sm">{t('units.list.archiveConfirm', { name: unit.name })}</Text>,
      labels: { confirm: t('common.archive'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await setUnitActiveMutation.mutateAsync(unit.id, false)
          notifications.show({ color: 'green', message: t('units.list.archivedMessage') })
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
          <ActionIcon component={Link} to="/admin/hotels" variant="subtle">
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
          {hotel.country}, {hotel.city}, {hotel.address}
        </Text>
        {(hotel.phone || hotel.email) && (
          <Text size="sm" c="dimmed" mt={4}>
            {[hotel.phone, hotel.email].filter(Boolean).join(' · ')}
          </Text>
        )}
      </Card>

      <Tabs defaultValue="categories">
        <Tabs.List
          ref={tabsListRef}
          style={{
            position: 'sticky',
            top: 'var(--app-shell-header-height)',
            zIndex: 10,
            backgroundColor: 'var(--mantine-color-body)',
            paddingTop: 'var(--mantine-spacing-md)',
          }}
        >
          <Tabs.Tab value="categories" leftSection={<IconBuildingSkyscraper size={16} />}>
            {t('hotels.detail.categoriesTab')}
          </Tabs.Tab>
          <Tabs.Tab value="units" leftSection={<IconDoor size={16} />}>
            {t('hotels.detail.unitsTab')}
          </Tabs.Tab>
          <Tabs.Tab value="media" leftSection={<IconPhoto size={16} />}>
            {t('hotels.detail.mediaTab')}
          </Tabs.Tab>
        </Tabs.List>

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

            <Box visibleFrom="sm">
              <Box
                style={{
                  ...stickyListHeaderStyle(tabsListHeight),
                  display: 'grid',
                  gridTemplateColumns: categoriesGridColumns,
                }}
              >
                <Text fw={600} size="sm">{t('categories.list.columnName')}</Text>
                <Text fw={600} size="sm">{t('categories.list.columnSharedMedia')}</Text>
                <Text fw={600} size="sm">{t('categories.list.columnStatus')}</Text>
                <div />
              </Box>
              {categoriesData?.results.map((category) => (
                <Box
                  key={category.id}
                  className="list-grid-row"
                  style={{ ...listGridBodyRowStyle, gridTemplateColumns: categoriesGridColumns }}
                >
                  <Text size="sm">{category.name}</Text>
                  <Text size="sm">{category.use_shared_media ? t('common.yes') : t('common.no')}</Text>
                  <Badge
                    color={category.is_active ? 'green' : 'gray'}
                    variant="light"
                    style={{ justifySelf: 'start' }}
                  >
                    {category.is_active ? t('common.active') : t('common.inactive')}
                  </Badge>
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
                </Box>
              ))}
            </Box>

            <Stack gap="xs" hiddenFrom="sm">
              {categoriesData?.results.map((category) => (
                <Card key={category.id} withBorder padding="sm">
                  <Group justify="space-between" wrap="nowrap">
                    <div>
                      <Text fw={500} size="sm">{category.name}</Text>
                      <Text size="xs" c="dimmed">
                        {t('categories.list.columnSharedMedia')}:{' '}
                        {category.use_shared_media ? t('common.yes') : t('common.no')}
                      </Text>
                    </div>
                    <Badge color={category.is_active ? 'green' : 'gray'} variant="light">
                      {category.is_active ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </Group>
                  <Group gap="xs" justify="flex-end" mt="xs">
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
                </Card>
              ))}
            </Stack>
          </Box>
          {isCategoriesError && (
            <QueryErrorState message={extractErrorMessage(categoriesError)} onRetry={() => refetchCategories()} />
          )}
          {!isCategoriesError && categoriesData?.results.length === 0 && (
            <Text c="dimmed" ta="center" mt="md">
              {t('hotels.detail.noCategories')}
            </Text>
          )}
          {categoryTotalPages > 1 && (
            <Group justify="center" mt="md">
              <Pagination value={categoryPage} onChange={setCategoryPage} total={categoryTotalPages} />
            </Group>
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

            <Box visibleFrom="sm">
              <Box
                style={{
                  ...stickyListHeaderStyle(tabsListHeight),
                  display: 'grid',
                  gridTemplateColumns: unitsGridColumns,
                }}
              >
                <Text fw={600} size="sm">{t('units.list.columnName')}</Text>
                <Text fw={600} size="sm">{t('units.list.columnCategory')}</Text>
                <Text fw={600} size="sm">{t('units.list.columnCapacity')}</Text>
                <Text fw={600} size="sm">{t('units.list.columnStatus')}</Text>
                <div />
              </Box>
              {unitsData?.results.map((unit) => (
                <Box
                  key={unit.id}
                  className="list-grid-row"
                  style={{ ...listGridBodyRowStyle, gridTemplateColumns: unitsGridColumns }}
                >
                  <Text size="sm">{unit.name}</Text>
                  <Text size="sm">
                    {unit.category ? (categoryNameById.get(unit.category) ?? '—') : '—'}
                  </Text>
                  <Text size="sm">
                    {t('units.list.capacityFormat', {
                      adults: unit.adult_capacity,
                      children: unit.child_capacity,
                    })}
                  </Text>
                  <Badge
                    color={unit.is_active ? 'green' : 'gray'}
                    variant="light"
                    style={{ justifySelf: 'start' }}
                  >
                    {unit.is_active ? t('common.active') : t('common.inactive')}
                  </Badge>
                  <Group gap="xs" justify="flex-end">
                    <ActionIcon variant="subtle" onClick={() => handleEditUnit(unit)}>
                      <IconPencil size={16} />
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      onClick={() => handleArchiveUnit(unit)}
                    >
                      <IconArchive size={16} />
                    </ActionIcon>
                  </Group>
                </Box>
              ))}
            </Box>

            <Stack gap="xs" hiddenFrom="sm">
              {unitsData?.results.map((unit) => (
                <Card key={unit.id} withBorder padding="sm">
                  <Group justify="space-between" wrap="nowrap">
                    <div>
                      <Text fw={500} size="sm">{unit.name}</Text>
                      <Text size="xs" c="dimmed">
                        {unit.category ? (categoryNameById.get(unit.category) ?? '—') : '—'}
                        {' · '}
                        {t('units.list.capacityFormat', {
                          adults: unit.adult_capacity,
                          children: unit.child_capacity,
                        })}
                      </Text>
                    </div>
                    <Badge color={unit.is_active ? 'green' : 'gray'} variant="light">
                      {unit.is_active ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </Group>
                  <Group gap="xs" justify="flex-end" mt="xs">
                    <ActionIcon variant="subtle" onClick={() => handleEditUnit(unit)}>
                      <IconPencil size={16} />
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      onClick={() => handleArchiveUnit(unit)}
                    >
                      <IconArchive size={16} />
                    </ActionIcon>
                  </Group>
                </Card>
              ))}
            </Stack>
          </Box>
          {isUnitsError && (
            <QueryErrorState message={extractErrorMessage(unitsError)} onRetry={() => refetchUnits()} />
          )}
          {!isUnitsError && unitsData?.results.length === 0 && (
            <Text c="dimmed" ta="center" mt="md">
              {t('hotels.detail.noUnits')}
            </Text>
          )}
          {unitTotalPages > 1 && (
            <Group justify="center" mt="md">
              <Pagination value={unitPage} onChange={setUnitPage} total={unitTotalPages} />
            </Group>
          )}
        </Tabs.Panel>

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
