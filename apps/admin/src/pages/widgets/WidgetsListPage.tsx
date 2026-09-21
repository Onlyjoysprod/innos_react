import {
  Accordion,
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  CopyButton,
  Divider,
  Group,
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
import { useV1UsersMeRetrieve, type Widget } from '@innos/api'
import { IconCheck, IconCopy, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WidgetI18nProvider, WidgetLivePreview } from '@innos/widget-ui'
import { useDeleteWidgetConfig, useWidgetConfigsList } from '../../features/widgets/api'
import { BookingButtonSection } from '../../features/widgets/BookingButtonSection'
import { WidgetFormModal } from '../../features/widgets/WidgetFormModal'
import { NoOwnerSelectedNotice } from '../../features/superuser/NoOwnerSelectedNotice'
import { useActAsStore } from '../../features/superuser/store'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'

const gridColumns = '1.5fr 1fr 1fr 1.4fr 76px'

export function WidgetsListPage() {
  const { t } = useTranslation()

  const [page, setPage] = useState(1)
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingWidget, setEditingWidget] = useState<Widget | undefined>(undefined)
  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data: me } = useV1UsersMeRetrieve()
  const actAsUserId = useActAsStore((state) => state.actAsUserId)
  const blockedForSuperuser = Boolean(me?.is_superuser) && !actAsUserId
  // `blockedForSuperuser` возвращает false, пока `me` ещё загружается (неизвестно,
  // а не подтверждённо разблокировано) — запросам, зависящим от act-as, тоже нужен `Boolean(me)`,
  // иначе суперпользователь без выбранного владельца отправляет их на мгновение раньше
  // и получает 400 «X-Act-As-User header required».
  const queriesEnabled = Boolean(me) && !blockedForSuperuser

  const { data, isLoading, isFetching, isError, error, refetch } = useWidgetConfigsList(
    { page, widget_type__in: ['booking', 'catalog'] },
    { query: { placeholderData: keepPreviousData, enabled: queriesEnabled } },
  )

  const currentPlan = useCurrentTariffPlan()

  const deleteMutation = useDeleteWidgetConfig()

  const handleCreate = () => {
    setEditingWidget(undefined)
    openForm()
  }

  const handleEdit = (widget: Widget) => {
    setEditingWidget(widget)
    openForm()
  }

  const handleDelete = (widget: Widget) => {
    modals.openConfirmModal({
      title: t('widgets.list.deleteTitle'),
      children: <Text size="sm">{t('widgets.list.deleteConfirm', { name: widget.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync({ id: widget.id })
          notifications.show({ color: 'green', message: t('widgets.list.deletedMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  const typeBadge = (widget: Widget) => (
    <Badge color={widget.widget_type === 'catalog' ? 'grape' : 'blue'} variant="light">
      {widget.widget_type === 'catalog' ? t('widgets.typeCatalog') : t('widgets.typeBooking')}
    </Badge>
  )

  const statusBadge = (widget: Widget) => (
    <Badge color={widget.is_active ? 'green' : 'gray'} variant="light">
      {widget.is_active ? t('common.active') : t('common.inactive')}
    </Badge>
  )

  const keyCopy = (widget: Widget) => (
    <CopyButton value={widget.widget_key}>
      {({ copied, copy }) => (
        <Group gap={4} wrap="nowrap">
          <Text size="xs" ff="monospace" truncate maw={120}>
            {widget.widget_key}
          </Text>
          <ActionIcon variant="subtle" size="sm" onClick={copy}>
            {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          </ActionIcon>
        </Group>
      )}
    </CopyButton>
  )

  return (
    <Tabs defaultValue="widgets" keepMounted={false}>
      <Tabs.List mb="md">
        <Tabs.Tab value="widgets">{t('widgets.list.tabs.widgets')}</Tabs.Tab>
        <Tabs.Tab value="button">{t('widgets.list.tabs.button')}</Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="button">
        <BookingButtonSection />
      </Tabs.Panel>

      <Tabs.Panel value="widgets">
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
            <Group justify="space-between" pt="md" pb="sm">
              <Group gap="sm">
                <Title order={2}>{t('widgets.list.title')}</Title>
                <TariffUsageBadge
                  label={t('tariffs.card.maxWidgets')}
                  current={data?.count}
                  limit={currentPlan?.max_widgets}
                />
              </Group>
              <Button
                leftSection={<IconPlus size={16} />}
                onClick={handleCreate}
                disabled={blockedForSuperuser}
              >
                {t('widgets.list.addButton')}
              </Button>
            </Group>
          </Box>

          <Box pos="relative">
            {blockedForSuperuser && <NoOwnerSelectedNotice />}

            {!blockedForSuperuser && (
              <>
                <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

                {/* Десктоп/планшет: grid-«таблица» с прилипающей строкой заголовка */}
                <Box visibleFrom="sm">
                  <Box
                    style={{
                      ...stickyListHeaderStyle(toolbarHeight),
                      display: 'grid',
                      gridTemplateColumns: gridColumns,
                    }}
                  >
                    <Text fw={600} size="sm">
                      {t('widgets.list.columnName')}
                    </Text>
                    <Text fw={600} size="sm">
                      {t('widgets.list.columnType')}
                    </Text>
                    <Text fw={600} size="sm">
                      {t('widgets.list.columnStatus')}
                    </Text>
                    <Text fw={600} size="sm">
                      {t('widgets.list.columnKey')}
                    </Text>
                    <div />
                  </Box>
                  {data?.results.map((widget) => (
                    <Box
                      key={widget.id}
                      className="list-grid-row"
                      style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
                    >
                      <Text size="sm">{widget.name}</Text>
                      <div>{typeBadge(widget)}</div>
                      <div>{statusBadge(widget)}</div>
                      {keyCopy(widget)}
                      <Group gap="xs" justify="flex-end">
                        <ActionIcon variant="subtle" onClick={() => handleEdit(widget)}>
                          <IconPencil size={16} />
                        </ActionIcon>
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          onClick={() => handleDelete(widget)}
                        >
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Group>
                    </Box>
                  ))}
                </Box>

                {/* Мобильные: список карточек вместо тесной/прокручиваемой таблицы */}
                <Stack gap="xs" hiddenFrom="sm">
                  {data?.results.map((widget) => (
                    <Card key={widget.id} withBorder padding="sm">
                      <Group justify="space-between" wrap="nowrap" align="flex-start">
                        <div>
                          <Text fw={500} size="sm">
                            {widget.name}
                          </Text>
                          <Group gap="xs" mt={4}>
                            {typeBadge(widget)}
                            {statusBadge(widget)}
                          </Group>
                        </div>
                      </Group>
                      <Group justify="space-between" align="center" mt="xs">
                        {keyCopy(widget)}
                        <Group gap="xs">
                          <ActionIcon variant="subtle" onClick={() => handleEdit(widget)}>
                            <IconPencil size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            onClick={() => handleDelete(widget)}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Group>
                    </Card>
                  ))}
                </Stack>

                {isError && (
                  <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />
                )}

                {!isError && !isLoading && data?.results.length === 0 && (
                  <Text c="dimmed" ta="center" mt="md">
                    {t('widgets.list.empty')}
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

          {!blockedForSuperuser && data && data.results.length > 0 && (
            <Stack gap="sm" mt="lg">
              <Divider />
              <div>
                <Title order={3}>{t('widgets.list.testingTitle')}</Title>
                <Text size="sm" c="dimmed">
                  {t('widgets.list.testingHint')}
                </Text>
              </div>
              <Accordion variant="separated">
                {data.results.map((widget) => (
                  <Accordion.Item key={widget.id} value={String(widget.id)}>
                    <Accordion.Control>
                      <Group gap="xs">
                        <Text fw={500}>{widget.name}</Text>
                        <Badge
                          color={widget.widget_type === 'catalog' ? 'grape' : 'blue'}
                          variant="light"
                        >
                          {widget.widget_type === 'catalog'
                            ? t('widgets.typeCatalog')
                            : t('widgets.typeBooking')}
                        </Badge>
                        {!widget.is_active && (
                          <Badge color="gray" variant="light">
                            {t('common.inactive')}
                          </Badge>
                        )}
                      </Group>
                    </Accordion.Control>
                    <Accordion.Panel>
                      {widget.is_active ? (
                        <WidgetI18nProvider language={widget.default_language || 'ru'}>
                          <WidgetLivePreview
                            widget={widget}
                            previewHint={t('widgets.form.embed.livePreviewHint')}
                          />
                        </WidgetI18nProvider>
                      ) : (
                        <Text size="sm" c="dimmed">
                          {t('widgets.list.testingInactiveNotice')}
                        </Text>
                      )}
                    </Accordion.Panel>
                  </Accordion.Item>
                ))}
              </Accordion>
            </Stack>
          )}

          <WidgetFormModal opened={formOpened} onClose={closeForm} widget={editingWidget} />
        </Stack>
      </Tabs.Panel>
    </Tabs>
  )
}
