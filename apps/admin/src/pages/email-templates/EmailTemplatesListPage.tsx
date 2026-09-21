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
import { ContentFormatEnum, TemplateTypeEnum, type EmailTemplate } from '@innos/api'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useActivateEmailTemplate, useDeleteEmailTemplate, useEmailTemplatesList } from '../../features/email-templates/api'
import { EmailTemplateFormModal } from '../../features/email-templates/EmailTemplateFormModal'
import { useCurrentTariffPlan } from '../../features/tariffs/api'
import { extractErrorMessage } from '../../shared/api/error'
import { listGridBodyRowStyle, stickyListHeaderStyle } from '../../shared/ui/listGrid'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { TariffUsageBadge } from '../../shared/ui/TariffUsageBadge'

const gridColumns = '1.5fr 1fr 1fr 1fr 76px'

export function EmailTemplatesListPage() {
  const { t } = useTranslation()

  const [page, setPage] = useState(1)
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | undefined>(undefined)
  const { ref: toolbarRef, height: toolbarHeight } = useElementSize()

  const { data, isLoading, isFetching, isError, error, refetch } = useEmailTemplatesList(
    { page },
    { query: { placeholderData: keepPreviousData } },
  )

  const currentPlan = useCurrentTariffPlan()

  const activateMutation = useActivateEmailTemplate()
  const deleteMutation = useDeleteEmailTemplate()

  const handleCreate = () => {
    setEditingTemplate(undefined)
    openForm()
  }

  const handleEdit = (template: EmailTemplate) => {
    setEditingTemplate(template)
    openForm()
  }

  const handleDelete = (template: EmailTemplate) => {
    modals.openConfirmModal({
      title: t('emailTemplates.list.deleteTitle'),
      children: <Text size="sm">{t('emailTemplates.list.deleteConfirm', { title: template.title })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync({ id: template.id })
          notifications.show({ color: 'green', message: t('emailTemplates.list.deletedMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const handleActivate = async (template: EmailTemplate) => {
    if (template.is_active) return
    try {
      await activateMutation.mutateAsync(template.id)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const totalPages = data ? Math.ceil(data.count / 20) : 0

  const typeLabel = (template: EmailTemplate) =>
    t(`emailTemplates.templateType.${template.template_type ?? TemplateTypeEnum.booking_email}`)

  const formatBadge = (template: EmailTemplate) => (
    <Badge color={template.content_format === ContentFormatEnum.html ? 'grape' : 'blue'} variant="light">
      {template.content_format === ContentFormatEnum.html
        ? t('emailTemplates.form.contentFormatHtml')
        : t('emailTemplates.form.contentFormatPlain')}
    </Badge>
  )

  // Включён (не disabled) даже для уже активного шаблона — disabled Switch
  // от Mantine отображается приглушённо-серым независимо от состояния
  // checked, из-за чего в очень похожем тумблере "контактный гость" было
  // невозможно визуально отличить активный вариант. Оставлен кликабельным с
  // no-op обработчиком вместо этого, чтобы сохранить обычный цвет "включено".
  const activeSwitch = (template: EmailTemplate) => (
    <Switch
      size="sm"
      checked={Boolean(template.is_active)}
      disabled={activateMutation.isPending}
      onChange={() => handleActivate(template)}
      aria-label={t('emailTemplates.list.activateLabel')}
    />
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
        <Group justify="space-between" pt="md" pb="sm">
          <div>
            <Group gap="sm">
              <Title order={2}>{t('emailTemplates.list.title')}</Title>
              <TariffUsageBadge
                label={t('tariffs.card.maxEmailTemplates')}
                current={data?.count}
                limit={currentPlan?.max_email_templates}
              />
            </Group>
            <Text size="sm" c="dimmed">
              {t('emailTemplates.list.hint')}
            </Text>
          </div>
          <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
            {t('emailTemplates.list.addButton')}
          </Button>
        </Group>
      </Box>

      <Box pos="relative">
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {/* Десктоп/планшет: grid-"таблица" с прилипающей строкой заголовка */}
        <Box visibleFrom="sm">
          <Box style={{ ...stickyListHeaderStyle(toolbarHeight), display: 'grid', gridTemplateColumns: gridColumns }}>
            <Text fw={600} size="sm">{t('emailTemplates.list.columnTitle')}</Text>
            <Text fw={600} size="sm">{t('emailTemplates.list.columnType')}</Text>
            <Text fw={600} size="sm">{t('emailTemplates.list.columnFormat')}</Text>
            <Text fw={600} size="sm">{t('emailTemplates.list.columnActive')}</Text>
            <div />
          </Box>
          {data?.results.map((template) => (
            <Box
              key={template.id}
              className="list-grid-row"
              style={{ ...listGridBodyRowStyle, gridTemplateColumns: gridColumns }}
            >
              <Text size="sm" truncate>{template.title}</Text>
              <Text size="sm" c="dimmed" truncate>{typeLabel(template)}</Text>
              <div>{formatBadge(template)}</div>
              <div>{activeSwitch(template)}</div>
              <Group gap="xs" justify="flex-end">
                <ActionIcon variant="subtle" onClick={() => handleEdit(template)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(template)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Box>
          ))}
        </Box>

        {/* Мобильный: список карточек вместо тесной/скроллящейся таблицы */}
        <Stack gap="xs" hiddenFrom="sm">
          {data?.results.map((template) => (
            <Card key={template.id} withBorder padding="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <div>
                  <Text fw={500} size="sm">{template.title}</Text>
                  <Text size="xs" c="dimmed">{typeLabel(template)}</Text>
                  <Group gap="xs" mt={4}>
                    {formatBadge(template)}
                  </Group>
                </div>
                <Tooltip label={t('emailTemplates.list.activateLabel')}>
                  <div>{activeSwitch(template)}</div>
                </Tooltip>
              </Group>
              <Group justify="flex-end" gap="xs" mt="xs">
                <ActionIcon variant="subtle" onClick={() => handleEdit(template)}>
                  <IconPencil size={16} />
                </ActionIcon>
                <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(template)}>
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Card>
          ))}
        </Stack>

        {isError && <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />}

        {!isError && !isLoading && data?.results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('emailTemplates.list.empty')}
          </Text>
        )}

        {totalPages > 1 && (
          <Group justify="center" mt="md">
            <Pagination value={page} onChange={setPage} total={totalPages} />
          </Group>
        )}
      </Box>

      <EmailTemplateFormModal opened={formOpened} onClose={closeForm} template={editingTemplate} />
    </Stack>
  )
}
