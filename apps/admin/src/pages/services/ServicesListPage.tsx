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
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure, useElementSize } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { useV1ServicesDestroy, useV1ServicesList, useV1UsersMeRetrieve, type Service } from '@innos/api'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ServiceFormModal } from '../../features/services/ServiceFormModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'
import { formatMoney } from '../../shared/utils/currency'

const servicesQueryKey = ['/api/v1/services/']
const gridColumns = '2fr 1fr 110px 76px'

export function ServicesListPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [page, setPage] = useState(1)
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingService, setEditingService] = useState<Service | undefined>(undefined)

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
  } = useV1ServicesList(
    { page },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } },
  )

  const currentPlan = useCurrentTariffPlan()

  const destroyMutation = useV1ServicesDestroy()

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: servicesQueryKey })

  const handleCreate = () => {
    setEditingService(undefined)
    openForm()
  }

  const handleEdit = (service: Service) => {
    setEditingService(service)
    openForm()
  }

  const handleDelete = (service: Service) => {
    modals.openConfirmModal({
      title: t('services.list.deleteTitle'),
      children: <Text size="sm">{t('services.list.deleteConfirm', { name: service.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await destroyMutation.mutateAsync({ id: service.id })
          notifications.show({ color: 'green', message: t('services.list.deletedMessage') })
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
              <Title order={2}>{t('nav.services')}</Title>
              <TariffUsageBadge
                label={t('tariffs.card.maxServices')}
                current={data?.count}
                limit={currentPlan?.max_services}
              />
            </Group>
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={handleCreate}
              disabled={blockedForSuperuser}
            >
              {t('services.list.addButton')}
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
            <Text fw={600} size="sm">{t('services.list.columnName')}</Text>
            <Text fw={600} size="sm">{t('services.list.columnPrice')}</Text>
            <Text fw={600} size="sm">{t('services.list.columnStatus')}</Text>
            <div />
          </Box>
          {data?.results.map((service) => (
            <Box
              key={service.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
            >
              <Text size="sm">{service.name}</Text>
              <Text size="sm">{formatMoney(service.price, service.currency)}</Text>
              <Badge color={service.is_active ? 'green' : 'gray'} variant="light" style={{ justifySelf: 'start' }}>
                {service.is_active ? t('common.active') : t('common.inactive')}
              </Badge>
              <Group gap="xs" justify="flex-end">
                <ActionIcon variant="subtle" onClick={() => handleEdit(service)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(service)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Box>
          ))}
        </Box>

        {/* Мобильные: список карточек вместо тесной/прокручиваемой таблицы */}
        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((service) => (
            <Card key={service.id} withBorder padding="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Text fw={500} size="sm">{service.name}</Text>
                  <Text size="xs" c="dimmed">{formatMoney(service.price, service.currency)}</Text>
                </div>
                <Badge color={service.is_active ? 'green' : 'gray'} variant="light">
                  {service.is_active ? t('common.active') : t('common.inactive')}
                </Badge>
              </Group>
              <Group gap="xs" justify="flex-end" mt="xs">
                <ActionIcon variant="subtle" onClick={() => handleEdit(service)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(service)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('services.list.empty')}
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

      <ServiceFormModal
        opened={formOpened}
        onClose={closeForm}
        service={editingService}
        onSuccess={invalidateList}
      />
    </Stack>
  )
}
