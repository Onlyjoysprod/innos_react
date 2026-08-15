export { PortalTargetContext, useWidgetPortalTarget } from './PortalTargetContext'
export { WidgetI18nProvider } from './WidgetI18nProvider'
export { default as widgetUiLocaleRu } from './locales/ru.json'
export { default as widgetUiLocaleEn } from './locales/en.json'
export { WidgetLivePreview } from './WidgetLivePreview'
export type { WidgetPreviewSource } from './types'
export { WidgetBookingModal } from './WidgetBookingModal'
export { WidgetCatalogGrid } from './WidgetCatalogGrid'
export { WidgetThemedButton } from './WidgetThemedButton'
export {
  DEFAULT_WIDGET_THEME,
  WIDGET_BUTTON_COLOR_KEYS,
  WIDGET_CONTAINER_COLOR_KEYS,
  WIDGET_HEX_COLOR_REGEX,
  buildWidgetThemeOverride,
  mergeWidgetTheme,
  type WidgetButtonTheme,
  type WidgetContainerTheme,
  type WidgetThemeConfig,
} from './theme'
