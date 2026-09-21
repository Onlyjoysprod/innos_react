import { Box, Button, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import type { Widget } from '@innos/api'
import { WidgetI18nProvider, WidgetLivePreview } from '@innos/widget-ui'
import { IconRefresh } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useRegenerateWidgetKey, useWidgetEmbedCode } from './api'
import { EmbedSnippetBox } from './EmbedSnippetBox'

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
      labels: {
        confirm: t('widgets.form.embed.regenerateConfirmButton'),
        cancel: t('common.cancel'),
      },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          const updated = await regenerateMutation.mutateAsync({ id: widget.id })
          onRegenerated(updated)
          await refetchEmbedCode()
          notifications.show({
            color: 'green',
            message: t('widgets.form.embed.regeneratedMessage'),
          })
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  return (
    <Box>
      <EmbedSnippetBox
        widgetKey={widget.widget_key}
        embedCode={data?.embed_code}
        isLoading={isLoading}
        isPlaceholderDomain={data?.is_placeholder_domain}
      />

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
