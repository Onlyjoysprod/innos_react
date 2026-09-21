// Подмножество полей Widget, которые реально читают WidgetLivePreview/WidgetCatalogGrid —
// намеренно уже, чем полный `Widget` из @innos/api (форма аутентифицированного
// /api/v1/widget-configs/), чтобы этот пакет работал из ЛЮБОГО из двух источников:
// у apps/admin уже есть на руках полный объект `Widget` (структурно удовлетворяет
// этому более узкому интерфейсу, изменения в местах вызова admin не нужны),
// а у реального embed apps/widget всегда есть только ПУБЛИЧНЫЙ конфиг
// (`WidgetPublicConfig`, из GET /api/widget/{key}/config/) плюс сам widget_key
// (известный из собственного атрибута data-innos-widget хост-страницы) — там тоже
// не нужно приведение типов.
export interface WidgetPreviewSource {
  widget_key: string
  widget_type?: string
  layout?: string
  layout_breakpoint?: number
  search_button_text?: string
  catalog_cards_per_slide?: number
}
