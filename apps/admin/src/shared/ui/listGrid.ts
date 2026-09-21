import type { CSSProperties } from 'react'

/**
 * Смещение sticky для заголовков списков на основе grid. Намеренно НЕ реализовано
 * через HTML <table>/<thead> + горизонтально прокручиваемую обёртку:
 * Table.ScrollContainer принудительно ставит overflow-x: auto, а согласно спецификации
 * CSS overflow это незаметно приводит и overflow-y к auto, превращая обёртку
 * в нежелательный containing block для sticky-позиционирования — прилипающий
 * заголовок тогда прилипает относительно этой обёртки, а не страницы.
 */
// columnGap должен совпадать с listGridRowStyle ниже — заголовок и каждая строка тела
// являются отдельными CSS Grid-контейнерами (см. doc-комментарий выше почему),
// поэтому колонки `fr` вычисляются независимо для каждой строки. Без одинакового
// зазора, зарезервированного в обоих, треки заголовка получаются пропорционально
// шире, чем у тела, и расходятся всё дальше вправо от колонки к колонке.
export function stickyListHeaderStyle(offsetPx: number): CSSProperties {
  return {
    position: 'sticky',
    top: `calc(var(--app-shell-header-height) + ${offsetPx}px)`,
    zIndex: 5,
    backgroundColor: 'var(--mantine-color-body)',
    borderBottom: '1px solid var(--mantine-color-default-border)',
    columnGap: 'var(--mantine-spacing-sm)',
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
