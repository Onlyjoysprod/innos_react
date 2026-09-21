import {
  Accordion,
  ActionIcon,
  Box,
  Button,
  Code,
  CopyButton,
  Group,
  LoadingOverlay,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { useV1UnitsList, type Widget } from '@innos/api'
import { IconCheck, IconCopy, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { useDeleteWidgetConfig, useWidgetConfigsList, useWidgetEmbedCode } from './api'
import { BookingButtonFormModal } from './BookingButtonFormModal'
import { EmbedSnippetBox } from './EmbedSnippetBox'

// Панель одной «кнопки на юнит»: сниппет для <head> + генератор сниппета
// самой кнопки по выбранному юниту.
function BookingButtonPanel({ widget }: { widget: Widget }) {
  const { t } = useTranslation()
  const { data: embedData, isLoading: embedLoading } = useWidgetEmbedCode(widget.id)
  const { data: unitsData } = useV1UnitsList({ page: 1, page_size: 200 })
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null)

  const unitOptions = (unitsData?.results ?? []).map((u) => ({
    value: String(u.id),
    label: u.name,
  }))
  const buttonSnippet = selectedUnitId
    ? `<button data-innos-book-unit="${selectedUnitId}">${t('widgets.button.embed.sampleButtonText')}</button>`
    : ''

  return (
    <Stack gap="lg">
      <div>
        <Text size="sm" fw={500} mb={4}>
          {t('widgets.button.embed.headScriptLabel')}
        </Text>
        <Text size="xs" c="dimmed" mb="xs">
          {t('widgets.button.embed.headScriptHint')}
        </Text>
        <EmbedSnippetBox
          widgetKey={widget.widget_key}
          embedCode={embedData?.embed_code}
          isLoading={embedLoading}
          isPlaceholderDomain={embedData?.is_placeholder_domain}
        />
      </div>

      <div>
        <Text size="sm" fw={500} mb={4}>
          {t('widgets.button.embed.unitSnippetLabel')}
        </Text>
        <Text size="xs" c="dimmed" mb="xs">
          {t('widgets.button.embed.unitSnippetHint')}
        </Text>
        <Select
          label={t('widgets.button.embed.unitPickerLabel')}
          placeholder={t('widgets.button.embed.unitPickerPlaceholder')}
          data={unitOptions}
          value={selectedUnitId}
          onChange={setSelectedUnitId}
          searchable
          clearable
          mb="sm"
        />
        {selectedUnitId && (
          <>
            <Group justify="flex-end" mb={4}>
              <CopyButton value={buttonSnippet}>
                {({ copied, copy }) => (
                  <Button
                    size="xs"
                    variant="subtle"
                    leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                    onClick={copy}
                  >
                    {copied ? t('common.copied') : t('common.copy')}
                  </Button>
                )}
              </CopyButton>
            </Group>
            <Code block>{buttonSnippet}</Code>
          </>
        )}
      </div>
    </Stack>
  )
}

export function BookingButtonSection() {
  const { t } = useTranslation()
  const [formOpened, { open: openForm, close: closeForm }] = useDisclosure(false)
  const [editingWidget, setEditingWidget] = useState<Widget | undefined>(undefined)

  const { data, isLoading, isFetching, isError, error, refetch } = useWidgetConfigsList({
    widget_type: 'button',
  })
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
      title: t('widgets.button.deleteTitle'),
      children: <Text size="sm">{t('widgets.button.deleteConfirm', { name: widget.name })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync({ id: widget.id })
          notifications.show({ color: 'green', message: t('widgets.button.deletedMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  const results = data?.results ?? []

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={3}>{t('widgets.button.title')}</Title>
          <Text size="sm" c="dimmed" maw={640}>
            {t('widgets.button.hint')}
          </Text>
        </div>
        <Button leftSection={<IconPlus size={16} />} onClick={handleCreate}>
          {t('widgets.button.addButton')}
        </Button>
      </Group>

      <Box pos="relative">
        <LoadingOverlay visible={isFetching} zIndex={100} overlayProps={{ blur: 1 }} />

        {isError && (
          <QueryErrorState message={extractErrorMessage(error)} onRetry={() => refetch()} />
        )}

        {!isError && !isLoading && results.length === 0 && (
          <Text c="dimmed" ta="center" mt="md">
            {t('widgets.button.empty')}
          </Text>
        )}

        {!isError && results.length > 0 && (
          <Accordion variant="separated">
            {results.map((widget) => (
              <Accordion.Item key={widget.id} value={String(widget.id)}>
                <Accordion.Control>
                  <Group justify="space-between" wrap="nowrap" pr="sm">
                    <Text fw={500}>{widget.name}</Text>
                    {/* stopPropagation — иначе клик по иконкам тоже сворачивает/разворачивает Accordion */}
                    <Group gap="xs" onClick={(event) => event.stopPropagation()}>
                      <ActionIcon variant="subtle" onClick={() => handleEdit(widget)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => handleDelete(widget)}>
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Group>
                  </Group>
                </Accordion.Control>
                <Accordion.Panel>
                  <BookingButtonPanel widget={widget} />
                </Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        )}
      </Box>

      <BookingButtonFormModal opened={formOpened} onClose={closeForm} widget={editingWidget} />
    </Stack>
  )
}
