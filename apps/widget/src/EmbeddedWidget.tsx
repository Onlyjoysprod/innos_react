import { Alert, Center, Loader } from '@mantine/core'
import { ApiError, useWidgetConfigRetrieve } from '@innos/api'
import { WidgetI18nProvider, WidgetLivePreview, type WidgetPreviewSource } from '@innos/widget-ui'
import { IconAlertCircle } from '@tabler/icons-react'

interface EmbeddedWidgetProps {
  widgetKey: string
}

// Известно только из атрибута `data-innos-widget` самой хост-страницы — в отличие
// от apps/admin (у которого уже есть аутентифицированный объект `Widget`,
// полученный из /api/v1/widget-configs/), реальный embed всегда получает только ПУБЛИЧНЫЙ
// конфиг. `WidgetPublicConfigSerializer` — намеренно другая,
// более узкая форма (widget/serializers.py) — без `id`/`hotels`/`units`/
// `allowed_domains`/и т.д., но она несёт все поля,
// которые реально читают WidgetLivePreview/WidgetCatalogGrid (см.
// WidgetPreviewSource), плюс `default_language` — язык, на котором этот виджет
// отображается (зафиксирован для каждого виджета, см. WidgetI18nProvider — никогда
// не определяется браузером, никогда не переключается изнутри самого виджета).
export function EmbeddedWidget({ widgetKey }: EmbeddedWidgetProps) {
  const configQuery = useWidgetConfigRetrieve(widgetKey)

  if (configQuery.isLoading) {
    return (
      <Center p="xl">
        <Loader size="sm" />
      </Center>
    )
  }

  if (configQuery.isError) {
    const blockedByDomain = configQuery.error instanceof ApiError && configQuery.error.status === 403
    return (
      <Alert color="red" icon={<IconAlertCircle size={16} />}>
        {blockedByDomain ? 'This widget is not allowed on this domain.' : 'Failed to load the widget.'}
      </Alert>
    )
  }

  const config = configQuery.data
  if (!config) return null
  const widget: WidgetPreviewSource = {
    widget_key: widgetKey,
    widget_type: config.widget_type,
    layout: config.layout,
    layout_breakpoint: config.layout_breakpoint,
    search_button_text: config.search_button_text,
    catalog_cards_per_slide: config.catalog_cards_per_slide,
  }

  return (
    <WidgetI18nProvider language={config.default_language || 'ru'}>
      <WidgetLivePreview widget={widget} />
    </WidgetI18nProvider>
  )
}
