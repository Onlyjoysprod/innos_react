import type { CSSProperties } from 'react'

/**
 * Sticky offset for grid-based list headers. Deliberately NOT implemented
 * with an HTML <table>/<thead> + horizontally-scrolling wrapper:
 * Table.ScrollContainer forces overflow-x: auto, and per the CSS overflow
 * spec that silently coerces overflow-y to auto too, turning the wrapper
 * into an unwanted sticky-positioning containing block — the sticky header
 * then sticks relative to that wrapper instead of the page.
 */
export function stickyListHeaderStyle(offsetPx: number): CSSProperties {
  return {
    position: 'sticky',
    top: `calc(var(--app-shell-header-height) + ${offsetPx}px)`,
    zIndex: 5,
    backgroundColor: 'var(--mantine-color-body)',
    borderBottom: '1px solid var(--mantine-color-default-border)',
  }
}

export const listGridRowStyle: CSSProperties = {
  display: 'grid',
  alignItems: 'center',
  paddingTop: 'var(--mantine-spacing-sm)',
  paddingBottom: 'var(--mantine-spacing-sm)',
  columnGap: 'var(--mantine-spacing-sm)',
}

export const listGridBodyRowStyle: CSSProperties = {
  ...listGridRowStyle,
  borderBottom: '1px solid var(--mantine-color-default-border)',
}
