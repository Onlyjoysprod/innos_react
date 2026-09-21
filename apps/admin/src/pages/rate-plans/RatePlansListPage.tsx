import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Group,
  LoadingOverlay,
  Pagination,
  Stack,
  Switch,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import { useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import {
  PriceModeEnum,
  PricingModeEnum,
  useV1RatePlansDestroy,
  useV1RatePlansList,
  useV1RatePlansPartialUpdate,
  useV1UsersMeRetrieve,
  type RatePlan,
} from '@innos/api'
import { IconCalendar, IconCopy, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { DuplicateRatePlanModal } from '../../features/rate-plans/DuplicateRatePlanModal'
import { ratePlansQueryKey } from '../../features/rate-plans/api'
import { RatePlanFormModal } from '../../features/rate-plans/RatePlanFormModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'

const gridColumns = '1.3fr 1.2fr 0.9fr 0.7fr 0.8fr 90px 120px 128px'

type ChannelField = 'available_front_desk' | 'available_booking_engine' | 'available_ota'

export function RatePlansListPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [page, setPage] = useState(1)
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingRatePlan, setEditingRatePlan] = useState<RatePlan | undefined>(undefined)
  const [duplicatingRatePlan, setDuplicatingRatePlan] = useState<RatePlan | undefined>(undefined)

  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` возвращает false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам, зависящим от act-as, тоже нужен `Boolean(me)`,
  // иначе суперпользователь без выбранного владельца отправляет их на мгновение раньше
  // и получает 400 «X-Act-As-User header required».
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useV1RatePlansList(
    { page },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } },
  )

  const currentPlan = useCurrentTariffPlan()

  const destroyMutation = useV1RatePlansDestroy()
  const updateChannelsMutation = useV1RatePlansPartialUpdate()

  // Оптимистичные переопределения на уровне строки для переключателей «Область применения» —
  // удерживают переключатель в положении, которое пользователь только что выбрал, пока PATCH
  // ещё выполняется, вместо того чтобы он визуально откатывался на мгновение до перезапроса
  // списка. Очищаются, как только приходит перезапрос после успешного сохранения
  // (чтобы никогда не расходиться с состоянием на сервере), либо сразу при ошибке.
  const [channelOverrides, setChannelOverrides] = useState<Record<number, Partial<Record<ChannelField, boolean>>>>({})

  const nameById = new Map((data?.results ?? []).map((rp) => [rp.id, rp.name]))

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: ratePlansQueryKey })

  const channelValue = (ratePlan: RatePlan, field: ChannelField): boolean =>
    channelOverrides[ratePlan.id]?.[field] ?? Boolean(ratePlan[field])

  const clearChannelOverride = (ratePlanId: number, field: ChannelField) => {
    setChannelOverrides((prev) => {
      if (!(field in (prev[ratePlanId] ?? {}))) return prev
      const rest = { ...prev[ratePlanId] }
      delete rest[field]
      return { ...prev, [ratePlanId]: rest }
    })
  }

  const handleToggleChannel = async (ratePlan: RatePlan, field: ChannelField, checked: boolean) => {
    setChannelOverrides((prev) => ({ ...prev, [ratePlan.id]: { ...prev[ratePlan.id], [field]: checked } }))
    try {
      await updateChannelsMutation.mutateAsync({ id: ratePlan.id, data: { [field]: checked } })
      await invalidateList()
      clearChannelOverride(ratePlan.id, field)
    } catch (error) {
      clearChannelOverride(ratePlan.id, field)
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const channelToggles = (ratePlan: RatePlan, direction: 'row' | 'column' = 'column') => (
    <Box style={{ display: 'flex', flexDirection: direction, gap: direction === 'row' ? 'var(--mantine-spacing-md)' : 4 }}>
      <Tooltip label={t('ratePlans.form.availableFrontDeskLabel')}>
        <Switch
          size="xs"
          label={t('ratePlans.list.channelFrontDeskShort')}
          styles={{ label: { fontSize: 11, paddingInlineStart: 4 } }}
          checked={channelValue(ratePlan, 'available_front_desk')}
          onChange={(event) => handleToggleChannel(ratePlan, 'available_front_desk', event.currentTarget.checked)}
        />
      </Tooltip>
      <Tooltip label={t('ratePlans.form.availableBookingEngineLabel')}>
        <Switch
          size="xs"
          label={t('ratePlans.list.channelBookingEngineShort')}
          styles={{ label: { fontSize: 11, paddingInlineStart: 4 } }}
          checked={channelValue(ratePlan, 'available_booking_engine')}
          onChange={(event) => handleToggleChannel(ratePlan, 'available_booking_engine', event.currentTarget.checked)}
        />
      </Tooltip>
      <Tooltip label={t('ratePlans.form.availableOtaLabel')}>
        <Switch
          size="xs"
          label={t('ratePlans.list.channelOtaShort')}
          styles={{ label: { fontSize: 11, paddingInlineStart: 4 } }}
          checked={channelValue(ratePlan, 'available_ota')}
          onChange={(event) => handleToggleChannel(ratePlan, 'available_ota', event.currentTarget.checked)}
        />
      </Tooltip>
    </Box>
  )

  const handleCreate = () => {
    setEditingRatePlan(undefined)
    openForm()
  }

  const handleEdit = (ratePlan: RatePlan) => {
    setEditingRatePlan(ratePlan)
    openForm()
  }

  const handleDelete = (ratePlan: RatePlan) => {
    modals.openConfirmModal({
      title: t('ratePlans.list.deleteTitle'),
      children: <Text size="sm">{t('ratePlans.list.deleteConfirm', { name: ratePlan.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await destroyMutation.mutateAsync({ id: ratePlan.id })
          notifications.show({ color: 'green', message: t('ratePlans.list.deletedMessage') })
          invalidateList()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  const priceSummary = (ratePlan: RatePlan): string => {
    if (ratePlan.price_mode === PriceModeEnum.derived) {
      const sourceName = ratePlan.derived_from ? (nameById.get(ratePlan.derived_from) ?? '—') : '—'
      const percent = Number(ratePlan.price_adjustment_percent ?? 0)
      const sign = percent > 0 ? '−' : percent < 0 ? '+' : ''
      return t('ratePlans.list.derivedFromFormat', {
        name: sourceName,
        sign,
        percent: Math.abs(percent),
      })
    }
    return t('ratePlans.list.manualPrice')
  }

  const minNightsSummary = (ratePlan: RatePlan): string => {
    if (ratePlan.min_nights_mode === 'inherited') {
      const sourceName = ratePlan.min_nights_source
        ? (nameById.get(ratePlan.min_nights_source) ?? '—')
        : '—'
      return t('ratePlans.list.inheritedFromFormat', { name: sourceName })
    }
    return String(ratePlan.min_nights ?? 0)
  }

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
              <Title order={2}>{t('nav.ratePlans')}</Title>
              <TariffUsageBadge
                label={t('tariffs.card.maxRatePlans')}
                current={data?.count}
                limit={currentPlan?.max_rate_plans}
              />
            </Group>
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={handleCreate}
              disabled={blockedForSuperuser}
            >
              {t('ratePlans.list.addButton')}
            </Button>
          </Group>
        </Stack>
      </Box>

      <Box pos="relative">
        {blockedForSuperuser && <NoOwnerSelectedNotice />}

        {!blockedForSuperuser && (
          <>
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {/* Десктоп/планшет: grid-«таблица» с прилипающей строкой заголовка */}
        <Box visibleFrom="sm">
          <Box style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}>
            <Text fw={600} size="sm">{t('ratePlans.list.columnName')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.list.columnPrice')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.list.columnMode')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.list.columnMinNights')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.list.columnStatus')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.list.columnUnits')}</Text>
            <Text fw={600} size="sm">{t('ratePlans.list.columnChannels')}</Text>
            <div />
          </Box>
          {data?.results.map((ratePlan) => (
            <Box
              key={ratePlan.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
            >
              <Text size="sm">{ratePlan.name}</Text>
              <Text size="sm">{priceSummary(ratePlan)}</Text>
              <Badge variant="light" color="blue" style={{ justifySelf: 'start' }}>
                {ratePlan.pricing_mode === PricingModeEnum.per_guest
                  ? t('ratePlans.list.modePerGuest')
                  : t('ratePlans.list.modePerUnit')}
              </Badge>
              <Text size="sm">{minNightsSummary(ratePlan)}</Text>
              <Badge color={ratePlan.is_active ? 'green' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                {ratePlan.is_active ? t('common.active') : t('common.inactive')}
              </Badge>
              <Text size="sm">{ratePlan.unit_ids?.length ?? 0}</Text>
              {channelToggles(ratePlan)}
              <Group gap="xs" justify="flex-end">
                <ActionIcon variant="subtle" onClick={() => navigate(`/admin/rate-plans/${ratePlan.id}/calendar`)}>
                  <IconCalendar size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => handleEdit(ratePlan)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => setDuplicatingRatePlan(ratePlan)}>
                  <IconCopy size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(ratePlan)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Box>
          ))}
        </Box>

        {/* Мобильные: список карточек вместо тесной/прокручиваемой таблицы */}
        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((ratePlan) => (
            <Card key={ratePlan.id} withBorder padding="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Text fw={500} size="sm">{ratePlan.name}</Text>
                  <Text size="xs" c="dimmed">{priceSummary(ratePlan)}</Text>
                  <Text size="xs" c="dimmed">
                    {t('ratePlans.list.columnMinNights')}: {minNightsSummary(ratePlan)} ·{' '}
                    {t('ratePlans.list.columnUnits')}: {ratePlan.unit_ids?.length ?? 0}
                  </Text>
                </div>
                <Badge color={ratePlan.is_active ? 'green' : 'gray'} variant="light">
                  {ratePlan.is_active ? t('common.active') : t('common.inactive')}
                </Badge>
              </Group>
              <Box mt="xs">{channelToggles(ratePlan, 'row')}</Box>
              <Group gap="xs" justify="flex-end" mt="xs">
                <ActionIcon variant="subtle" onClick={() => navigate(`/admin/rate-plans/${ratePlan.id}/calendar`)}>
                  <IconCalendar size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => handleEdit(ratePlan)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => setDuplicatingRatePlan(ratePlan)}>
                  <IconCopy size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(ratePlan)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('ratePlans.list.empty')}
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

      <RatePlanFormModal
        opened={formOpened}
        onClose={closeForm}
        ratePlan={editingRatePlan}
        onSuccess={invalidateList}
      />

      <DuplicateRatePlanModal
        ratePlan={duplicatingRatePlan}
        onClose={() => setDuplicatingRatePlan(undefined)}
        onSuccess={invalidateList}
      />
    </Stack>
  )
}
