// The subset of Widget's fields WidgetLivePreview/WidgetCatalogGrid actually
// read — deliberately narrower than @innos/api's full `Widget` (the
// authenticated /api/v1/widget-configs/ shape) so this package works from
// EITHER source: apps/admin already has a full `Widget` object in hand
// (structurally satisfies this narrower interface, no changes needed at
// admin's call sites), while apps/widget's real embed only ever has the
// PUBLIC config (`WidgetPublicConfig`, from GET /api/widget/{key}/config/)
// plus the widget_key itself (known from the host page's own
// data-innos-widget attribute) — no cast needed there either.
export interface WidgetPreviewSource {
  widget_key: string
  widget_type?: string
  layout?: string
  layout_breakpoint?: number
  search_button_text?: string
  catalog_cards_per_slide?: number
}
