import {
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  Group,
  LoadingOverlay,
  Pagination,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedValue, useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { useV1HotelsDestroy, useV1HotelsList, useV1UsersMeRetrieve, type Hotel } from '@innos/api'
import {
  IconArchive,
  IconArchiveOff,
  IconBuildingSkyscraper,
  IconPencil,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { HotelFormModal } from '../../features/hotels/HotelFormModal'
import { hotelsQueryKey, useSetHotelActive } from '../../features/hotels/api'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'

const gridColumns = '2fr 1fr 1.5fr 0.6fr 110px 76px'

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
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived'>('active')
  const [page, setPage] = useState(1)

  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingHotel, setEditingHotel] = useState<Hotel | undefined>(undefined)

  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` даёт false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам в рамках act-as тоже нужен
  // `Boolean(me)`, иначе суперпользователь без выбранного владельца
  // отправляет их на такт раньше и получает 400 "X-Act-As-User header required".
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useV1HotelsList(
    { search: debouncedSearch || undefined, is_active: statusFilter === 'archived' ? false : undefined, page },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } },
  )

  // Отдельно от (доступного к поиску/фильтрации) запроса списка выше — бейджу
  // использования нужно настоящее общее число активных отелей владельца, а не
  // то, до чего его сузил текущий фильтр поиска/статуса.
  const { data: hotelsCountData } = useV1HotelsList({ page: 1 }, { query: { enabled: queriesEnabled } })
  const currentPlan = useCurrentTariffPlan()

  const destroyMutation = useV1HotelsDestroy()
  const setActiveMutation = useSetHotelActive()

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: hotelsQueryKey })

  const handleCreate = () => {
    setEditingHotel(undefined)
    openForm()
  }

  const handleEdit = (hotel: Hotel) => {
    setEditingHotel(hotel)
    openForm()
  }

  const handleArchive = (hotel: Hotel) => {
    modals.openConfirmModal({
      title: t('hotels.list.archiveTitle'),
      children: <Text size="sm">{t('hotels.list.archiveConfirm', { name: hotel.name })}</Text>,
      labels: { confirm: t('common.archive'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          // Эндпоинт DELETE теперь всегда архивирует (hotels/views.py
          // perform_destroy) — настоящего удаления больше нет.
          await destroyMutation.mutateAsync({ id: hotel.id })
          notifications.show({ color: 'green', message: t('hotels.list.archivedMessage') })
          invalidateList()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const handleUnarchive = (hotel: Hotel) => {
    modals.openConfirmModal({
      title: t('hotels.list.unarchiveTitle'),
      children: <Text size="sm">{t('hotels.list.unarchiveConfirm', { name: hotel.name })}</Text>,
      labels: { confirm: t('common.restore'), cancel: t('common.cancel') },
      onConfirm: async () => {
        try {
          await setActiveMutation.mutateAsync(hotel.id, true)
          notifications.show({ color: 'green', message: t('hotels.list.unarchivedMessage') })
          invalidateList()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  const statusAction = (hotel: Hotel) =>
    hotel.is_active ? (
      <ActionIcon variant="subtle" color="red" onClick={() => handleArchive(hotel)}>
        <IconArchive size={16} />
      </ActionIcon>
    ) : (
      <ActionIcon variant="subtle" onClick={() => handleUnarchive(hotel)}>
        <IconArchiveOff size={16} />
      </ActionIcon>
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
              <Title order={2}>{t('nav.hotels')}</Title>
              <TariffUsageBadge
                label={t('tariffs.card.maxHotels')}
                current={hotelsCountData?.count}
                limit={currentPlan?.max_hotels}
              />
            </Group>
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={handleCreate}
              disabled={blockedForSuperuser}
            >
              {t('hotels.list.addButton')}
            </Button>
          </Group>

          <Group>
            <TextInput
              placeholder={t('hotels.list.searchPlaceholder')}
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value)
                setPage(1)
              }}
              maw={400}
              style={{ flex: 1 }}
            />
            <SegmentedControl
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value as 'active' | 'archived')
                setPage(1)
              }}
              data={[
                { value: 'active', label: t('hotels.list.statusFilterActive') },
                { value: 'archived', label: t('hotels.list.statusFilterArchived') },
              ]}
            />
          </Group>
        </Stack>
      </Box>

      <Box pos="relative">
        {blockedForSuperuser && <NoOwnerSelectedNotice />}

        {!blockedForSuperuser && (
          <>
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {/* Десктоп/планшет: grid-"таблица" с прилипающей строкой заголовка */}
        <Box visibleFrom="sm">
          <Box style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}>
            <Text fw={600} size="sm">{t('hotels.list.columnName')}</Text>
            <Text fw={600} size="sm">{t('hotels.list.columnType')}</Text>
            <Text fw={600} size="sm">{t('hotels.list.columnLocation')}</Text>
            <Text fw={600} size="sm">{t('hotels.list.columnStars')}</Text>
            <Text fw={600} size="sm">{t('hotels.list.columnStatus')}</Text>
            <div />
          </Box>
          {data?.results.map((hotel) => (
            <Box
              key={hotel.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns, cursor: 'pointer' }}
              onClick={() => navigate(`/admin/hotels/${hotel.id}`)}
            >
              <Group gap="sm" wrap="nowrap">
                <Avatar src={hotel.logo_url} radius="sm" size={36} color="blue">
                  <IconBuildingSkyscraper size={18} />
                </Avatar>
                <Text size="sm">{hotel.name}</Text>
              </Group>
              <Text size="sm">{propertyTypeLabels[hotel.property_type ?? 'hotel']}</Text>
              <Text size="sm">
                {hotel.city}, {hotel.country}
              </Text>
              <Text size="sm">{hotel.star_rating ?? '—'}</Text>
              <Badge color={hotel.is_active ? 'green' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                {hotel.is_active ? t('common.active') : t('common.inactive')}
              </Badge>
              <Group gap="xs" justify="flex-end" onClick={(event) => event.stopPropagation()}>
                <ActionIcon variant="subtle" onClick={() => handleEdit(hotel)}>
                  <IconPencil size={16} />
                </ActionIcon>
                {statusAction(hotel)}
              </Group>
            </Box>
          ))}
        </Box>

        {/* Мобильный: список карточек вместо тесной/скроллящейся таблицы */}
        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((hotel) => (
            <Card
              key={hotel.id}
              withBorder
              padding="sm"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/admin/hotels/${hotel.id}`)}
            >
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <Group gap="sm" wrap="nowrap">
                  <Avatar src={hotel.logo_url} radius="sm" size={36} color="blue">
                    <IconBuildingSkyscraper size={18} />
                  </Avatar>
                  <div>
                    <Text fw={500} size="sm">{hotel.name}</Text>
                    <Text size="xs" c="dimmed">
                      {propertyTypeLabels[hotel.property_type ?? 'hotel']} · {hotel.city}, {hotel.country}
                    </Text>
                  </div>
                </Group>
                <Badge color={hotel.is_active ? 'green' : 'gray'} variant="light">
                  {hotel.is_active ? t('common.active') : t('common.inactive')}
                </Badge>
              </Group>
              <Group gap="xs" justify="flex-end" mt="xs" onClick={(event) => event.stopPropagation()}>
                <ActionIcon variant="subtle" onClick={() => handleEdit(hotel)}>
                  <IconPencil size={16} />
                </ActionIcon>
                {statusAction(hotel)}
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('hotels.list.empty')}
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

      <HotelFormModal
        opened={formOpened}
        onClose={closeForm}
        hotel={editingHotel}
        onSuccess={invalidateList}
      />
    </Stack>
  )
}
