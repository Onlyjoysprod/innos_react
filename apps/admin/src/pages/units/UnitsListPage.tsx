import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Drawer,
  Group,
  LoadingOverlay,
  Pagination,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedValue, useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import {
  useV1HotelsList,
  useV1UnitCategoriesList,
  useV1UnitsList,
  useV1UsersMeRetrieve,
  type Unit,
} from '@innos/api'
import { IconArchive, IconArchiveOff, IconCopy, IconFilter, IconPlus, IconSearch, IconPencil } from '@tabler/icons-react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DuplicateUnitModal } from '../../features/units/DuplicateUnitModal'
import { unitsQueryKey, useSetUnitActive } from '../../features/units/api'
import { UnarchiveUnitModal } from '../../features/units/UnarchiveUnitModal'
import { UnitFormModal } from '../../features/units/UnitFormModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'

const gridColumns = '2fr 1.3fr 1.3fr 1fr 110px 76px'

export function UnitsListPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [hotelFilter, setHotelFilter] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived'>('active')
  const [page, setPage] = useState(1)

  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingUnit, setEditingUnit] = useState<Unit | undefined>(undefined)
  const [duplicatingUnit, setDuplicatingUnit] = useState<Unit | undefined>(undefined)
  const [unarchivingUnit, setUnarchivingUnit] = useState<Unit | undefined>(undefined)

  const [filtersOpened, { open: openFilters, close: closeFilters }] = useDisclosure(false)
  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` возвращает false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам, зависящим от act-as, тоже нужен `Boolean(me)`,
  // иначе суперпользователь без выбранного владельца отправляет их на мгновение раньше
  // и получает 400 «X-Act-As-User header required».
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  const { data: hotelsData } = useV1HotelsList({ page: 1 }, { query: { enabled: queriesEnabled } })
  // GET /hotels/ теперь по умолчанию скрывает архивные отели, как и юниты —
  // второй запрос нужен, чтобы поиск названия ниже продолжал работать для юнита,
  // чей собственный отель был архивирован (например, каскадно вместе с ним),
  // а такой юнит в любом случае показывается только под фильтром "Архивные".
  const { data: archivedHotelsData } = useV1HotelsList(
    { page: 1, is_active: false },
    { query: { enabled: queriesEnabled } },
  )
  const { data: categoriesData } = useV1UnitCategoriesList({}, { query: { enabled: queriesEnabled } })
  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useV1UnitsList(
    {
      search: debouncedSearch || undefined,
      hotel_id: hotelFilter ? Number(hotelFilter) : undefined,
      is_active: statusFilter === 'archived' ? false : undefined,
      page,
    },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } },
  )

  // Отдельно от (поисково/фильтруемого) запроса списка выше — бейджу использования
  // нужно настоящее общее количество активных юнитов владельца (номера + отдельно стоящие
  // юниты вместе, так же, как определяется max_units), а не то, до чего его сузил
  // текущий фильтр поиска/отеля/статуса.
  const { data: unitsCountData } = useV1UnitsList({ page: 1 }, { query: { enabled: queriesEnabled } })
  const currentPlan = useCurrentTariffPlan()

  const setActiveMutation = useSetUnitActive()

  const hotelNameById = new Map(
    [...(hotelsData?.results ?? []), ...(archivedHotelsData?.results ?? [])].map((h) => [h.id, h.name]),
  )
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

  const handleArchive = (unit: Unit) => {
    modals.openConfirmModal({
      title: t('units.list.archiveTitle'),
      children: <Text size="sm">{t('units.list.archiveConfirm', { name: unit.name })}</Text>,
      labels: { confirm: t('common.archive'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await setActiveMutation.mutateAsync(unit.id, false)
          notifications.show({ color: 'green', message: t('units.list.archivedMessage') })
          invalidateList()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  const statusAction = (unit: Unit) =>
    unit.is_active ? (
      <ActionIcon variant="subtle" color="red" onClick={() => handleArchive(unit)}>
        <IconArchive size={16} />
      </ActionIcon>
    ) : (
      <ActionIcon variant="subtle" onClick={() => setUnarchivingUnit(unit)}>
        <IconArchiveOff size={16} />
      </ActionIcon>
    )

  const filterFields = (
    <>
      <TextInput
        placeholder={t('units.list.searchPlaceholder')}
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(event) => {
          setSearch(event.currentTarget.value)
          setPage(1)
        }}
        maw={320}
        style={{ flex: 1 }}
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
      <SegmentedControl
        value={statusFilter}
        onChange={(value) => {
          setStatusFilter(value as 'active' | 'archived')
          setPage(1)
        }}
        data={[
          { value: 'active', label: t('units.list.statusFilterActive') },
          { value: 'archived', label: t('units.list.statusFilterArchived') },
        ]}
      />
    </>
  )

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
            <Group gap="sm">
              <Title order={2}>{t('units.list.title')}</Title>
              <TariffUsageBadge
                label={t('tariffs.card.maxUnits')}
                current={unitsCountData?.count}
                limit={currentPlan?.max_units}
              />
            </Group>
            <Group gap="xs">
              <ActionIcon
                variant="default"
                size="lg"
                hiddenFrom="sm"
                onClick={openFilters}
                aria-label={t('units.list.filtersButton')}
              >
                <IconFilter size={16} />
              </ActionIcon>
              <Button
                leftSection={<IconPlus size={16} />}
                onClick={handleCreate}
                disabled={blockedForSuperuser}
              >
                {t('units.list.addButton')}
              </Button>
            </Group>
          </Group>

          <Group visibleFrom="sm">{filterFields}</Group>
        </Stack>
      </Box>

      <Drawer
        opened={filtersOpened}
        onClose={closeFilters}
        position="right"
        title={t('units.list.filtersButton')}
        hiddenFrom="sm"
        size="85%"
      >
        <Stack>
          {filterFields}
          <Button onClick={closeFilters}>{t('common.apply')}</Button>
        </Stack>
      </Drawer>

      <Box pos="relative">
        {blockedForSuperuser && <NoOwnerSelectedNotice />}

        {!blockedForSuperuser && (
          <>
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {/* Десктоп/планшет: grid-«таблица» с прилипающей строкой заголовка */}
        <Box visibleFrom="sm">
          <Box style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}>
            <Text fw={600} size="sm">{t('units.list.columnName')}</Text>
            <Text fw={600} size="sm">{t('units.list.columnHotel')}</Text>
            <Text fw={600} size="sm">{t('units.list.columnCategory')}</Text>
            <Text fw={600} size="sm">{t('units.list.columnCapacity')}</Text>
            <Text fw={600} size="sm">{t('units.list.columnStatus')}</Text>
            <div />
          </Box>
          {data?.results.map((unit) => (
            <Box
              key={unit.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
            >
              <Text size="sm">{unit.name}</Text>
              <Text size="sm">
                {unit.hotel ? (
                  (hotelNameById.get(unit.hotel) ?? '—')
                ) : (
                  <Text c="dimmed" fs="italic" span>
                    {t('units.list.standaloneLabel')}
                  </Text>
                )}
              </Text>
              <Text size="sm">{unit.category ? (categoryNameById.get(unit.category) ?? '—') : '—'}</Text>
              <Text size="sm">
                {t('units.list.capacityFormat', {
                  adults: unit.adult_capacity,
                  children: unit.child_capacity,
                })}
              </Text>
              <Badge color={unit.is_active ? 'green' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                {unit.is_active ? t('common.active') : t('common.inactive')}
              </Badge>
              <Group gap="xs" justify="flex-end">
                <ActionIcon variant="subtle" onClick={() => handleEdit(unit)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => setDuplicatingUnit(unit)}>
                  <IconCopy size={16} />
                </ActionIcon>
                {statusAction(unit)}
              </Group>
            </Box>
          ))}
        </Box>

        {/* Мобильные: список карточек вместо тесной/прокручиваемой таблицы */}
        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((unit) => (
            <Card key={unit.id} withBorder padding="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Text fw={500} size="sm">{unit.name}</Text>
                  <Text size="xs" c="dimmed">
                    {unit.hotel ? (hotelNameById.get(unit.hotel) ?? '—') : t('units.list.standaloneLabel')}
                    {unit.category ? ` · ${categoryNameById.get(unit.category) ?? '—'}` : ''}
                  </Text>
                  <Text size="xs" c="dimmed">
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
                <ActionIcon variant="subtle" onClick={() => handleEdit(unit)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => setDuplicatingUnit(unit)}>
                  <IconCopy size={16} />
                </ActionIcon>
                {statusAction(unit)}
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('units.list.empty')}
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

      <UnitFormModal
        opened={formOpened}
        onClose={closeForm}
        unit={editingUnit}
        onSuccess={invalidateList}
      />

      <DuplicateUnitModal
        unit={duplicatingUnit}
        onClose={() => setDuplicatingUnit(undefined)}
        onSuccess={invalidateList}
      />

      <UnarchiveUnitModal
        unit={unarchivingUnit}
        onClose={() => setUnarchivingUnit(undefined)}
        onSuccess={invalidateList}
      />
    </Stack>
  )
}
