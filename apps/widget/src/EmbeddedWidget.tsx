import { Alert, Center, Loader } from '@mantine/core'
import { ApiError, useWidgetConfigRetrieve } from '@innos/api'
import { WidgetI18nProvider, WidgetLivePreview, type WidgetPreviewSource } from '@innos/widget-ui'
import { IconAlertCircle } from '@tabler/icons-react'

interface EmbeddedWidgetProps {
  widgetKey: string
}

// Only known from the host page's own `data-innos-widget` attribute — unlike
// apps/admin (which already has an authenticated `Widget` object in hand
// from /api/v1/widget-configs/), the real embed only ever gets the PUBLIC
// config. `WidgetPublicConfigSerializer` is a deliberately different,
// narrower shape (widget/serializers.py) — no `id`/`hotels`/`units`/
// `allowed_domains`/etc, but it does carry every field
// WidgetLivePreview/WidgetCatalogGrid actually read (see
// WidgetPreviewSource), plus `default_language` for the language this widget
// renders in (fixed per-widget, see WidgetI18nProvider — never
// browser-detected, never switchable from inside the widget itself).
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
