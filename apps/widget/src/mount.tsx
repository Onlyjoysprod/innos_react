import mantineCoreStyles from '@mantine/core/styles.css?inline'
import mantineDatesStyles from '@mantine/dates/styles.css?inline'
import { MantineProvider } from '@mantine/core'
import { PortalTargetContext } from '@innos/widget-ui'
import widgetUiStyles from '@innos/widget-ui/widget.css?inline'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { EmbeddedWidget } from './EmbeddedWidget'

// Bundled once as strings (Vite's `?inline` import, see vite-env.d.ts) — kept
// out of the document's own <head> entirely, injected straight into each
// shadow root instead. Mantine's static stylesheets define their CSS custom
// properties under a `:root` selector, which — inside a shadow root — never
// matches the shadow HOST (`:root` always means the real top-level document
// element, regardless of where the stylesheet itself lives). Rewriting to
// `:host, :root` keeps the exact same rule working whether or not it ends up
// inside a shadow tree, with no behavior change for the `:root` case.
const SHADOW_CSS = [mantineCoreStyles, mantineDatesStyles, widgetUiStyles]
  .join('\n')
  .replace(/:root/g, ':host, :root')

// One shared QueryClient at module scope — if the same widget_key is
// embedded twice on one host page (or the owner's own site re-renders the
// snippet), requests for identical data dedupe instead of re-fetching.
const queryClient = new QueryClient()

/**
 * Mounts one widget instance into `container`, fully isolated via Shadow DOM
 * — this is the actual style-isolation guarantee the whole app exists for:
 * host-page CSS can never reach into a shadow tree's rendered content
 * (except a handful of always-inherited properties like font-family/color,
 * the same as it always has for any element), and this widget's own Mantine
 * styles can never leak out onto the host page, since they're scoped to a
 * `<style>` living entirely inside the shadow root rather than the real
 * document `<head>`.
 */
export function mountInnosWidget(container: HTMLElement, widgetKey: string): void {
  const shadow = container.attachShadow({ mode: 'open' })

  const styleEl = document.createElement('style')
  styleEl.textContent = SHADOW_CSS
  shadow.appendChild(styleEl)

  // A single wrapper containing BOTH the React mount point and the portal
  // target, passed to `getRootElement` below — Mantine writes
  // `data-mantine-color-scheme="light"` onto whatever `getRootElement()`
  // returns, and a lot of its own CSS (e.g. Popover/Select dropdown
  // background-color) is scoped by a plain `[data-mantine-color-scheme]
  // .foo` ancestor selector. A plain attribute selector can't cross the
  // shadow boundary (unlike `:host`), so that attribute has to live on a
  // node INSIDE this shadow root — putting it on `shadow.host` itself (in
  // the host page's light DOM) left every such rule silently unmatched,
  // rendering as transparent/unstyled. Portaled content (Popover/Select/
  // Modal dropdowns) needs to be a descendant of this same wrapper too, not
  // just a sibling, for the same reason — hence portalTarget nested inside
  // rootWrapper rather than appended straight to `shadow`.
  const rootWrapper = document.createElement('div')
  shadow.appendChild(rootWrapper)

  const portalTarget = document.createElement('div')
  rootWrapper.appendChild(portalTarget)

  const mountPoint = document.createElement('div')
  rootWrapper.appendChild(mountPoint)

  createRoot(mountPoint).render(
    <StrictMode>
      <MantineProvider getRootElement={() => rootWrapper} cssVariablesSelector=":host">
        <QueryClientProvider client={queryClient}>
          <PortalTargetContext.Provider value={portalTarget}>
            <EmbeddedWidget widgetKey={widgetKey} />
          </PortalTargetContext.Provider>
        </QueryClientProvider>
      </MantineProvider>
    </StrictMode>,
  )
}
