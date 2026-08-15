import './apiConfig'
import { mountInnosWidget } from './mount'

// Matches the backend's own embed_code snippet exactly (widget/views.py
// WidgetViewSet.embed_code):
//   <div data-innos-widget="{widget_key}" data-widget-type="{widget_type}"></div>
//   <script src=".../embed.js" data-widget-key="{widget_key}" async></script>
// Mount target and widget_key both come from the div's own
// `data-innos-widget` attribute — the script tag's `data-widget-key` is
// redundant in that snippet and deliberately not read here.
function mountAll(): void {
  const containers = document.querySelectorAll<HTMLElement>('[data-innos-widget]')
  containers.forEach((container) => {
    const widgetKey = container.dataset.innosWidget
    if (!widgetKey) return
    mountInnosWidget(container, widgetKey)
  })
}

// The <script> loading this file is typically `async` (per the backend's own
// snippet) — it can execute before or after the rest of the host page's HTML
// (including the `data-innos-widget` div) has parsed, so both cases need
// handling explicitly rather than assuming DOMContentLoaded hasn't fired yet.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountAll)
} else {
  mountAll()
}
