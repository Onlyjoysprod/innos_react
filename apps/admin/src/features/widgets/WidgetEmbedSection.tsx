import { Alert, Box, Button, Code, CopyButton, Group, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import type { Widget } from '@innos/api'
import { WidgetI18nProvider, WidgetLivePreview } from '@innos/widget-ui'
import { IconAlertCircle, IconCheck, IconCopy, IconRefresh } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useRegenerateWidgetKey, useWidgetEmbedCode } from './api'

interface WidgetEmbedSectionProps {
  widget: Widget
  onRegenerated: (widget: Widget) => void
}

export function WidgetEmbedSection({ widget, onRegenerated }: WidgetEmbedSectionProps) {
  const { t } = useTranslation()
  const { data, isLoading, refetch: refetchEmbedCode } = useWidgetEmbedCode(widget.id)
  const regenerateMutation = useRegenerateWidgetKey()

  const handleRegenerate = () => {
    modals.openConfirmModal({
      title: t('widgets.form.embed.regenerateTitle'),
      children: <Text size="sm">{t('widgets.form.embed.regenerateConfirm')}</Text>,
      labels: { confirm: t('widgets.form.embed.regenerateConfirmButton'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          const updated = await regenerateMutation.mutateAsync({ id: widget.id })
          onRegenerated(updated)
          await refetchEmbedCode()
          notifications.show({ color: 'green', message: t('widgets.form.embed.regeneratedMessage') })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  return (
    <Box>
      <Group justify="space-between" align="flex-end" mb="md">
        <div>
          <Text size="xs" c="dimmed">
            {t('widgets.form.embed.widgetKeyLabel')}
          </Text>
          <Text size="sm" ff="monospace">
            {widget.widget_key}
          </Text>
        </div>
        <CopyButton value={widget.widget_key}>
          {({ copied, copy }) => (
            <Button
              size="xs"
              variant="light"
              leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              onClick={copy}
            >
              {copied ? t('common.copied') : t('common.copy')}
            </Button>
          )}
        </CopyButton>
      </Group>

      <Group justify="space-between" align="center" mb={4}>
        <Text size="xs" c="dimmed">
          {t('widgets.form.embed.snippetLabel')}
        </Text>
        {data && (
          <CopyButton value={data.embed_code}>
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
        )}
      </Group>
      <Code block>{isLoading ? '…' : data?.embed_code}</Code>

      {data?.is_placeholder_domain && (
        <Alert color="yellow" icon={<IconAlertCircle size={16} />} mt="sm">
          {t('widgets.form.embed.placeholderNotice')}
        </Alert>
      )}

      <Button
        mt="sm"
        variant="light"
        color="red"
        leftSection={<IconRefresh size={16} />}
        onClick={handleRegenerate}
        loading={regenerateMutation.isPending}
      >
        {t('widgets.form.embed.regenerateButton')}
      </Button>

      <Text size="xs" c="dimmed" mt="lg" mb="xs">
        {t('widgets.form.embed.livePreviewLabel')}
      </Text>
      <WidgetI18nProvider language={widget.default_language || 'ru'}>
        <WidgetLivePreview widget={widget} previewHint={t('widgets.form.embed.livePreviewHint')} />
      </WidgetI18nProvider>
    </Box>
  )
}
