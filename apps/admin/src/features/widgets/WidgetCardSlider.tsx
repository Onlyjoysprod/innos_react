import { ActionIcon, Box, Group } from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'

const GAP = 12

// Container-width breakpoints, not viewport — the widget can embed in an
// arbitrary-width host-page column, same reasoning as WidgetLivePreview's
// own layout_breakpoint handling (see its comment). Below 576px effectively
// a phone-width column, 576-991 a tablet-width one, everything else uses the
// owner-configured desktop count.
const MOBILE_MAX_WIDTH = 576
const TABLET_MAX_WIDTH = 992

function resolveCardsPerView(containerWidth: number, desktopCount: number): number {
  if (containerWidth === 0) return desktopCount
  if (containerWidth < MOBILE_MAX_WIDTH) return 1
  if (containerWidth < TABLET_MAX_WIDTH) return Math.min(2, desktopCount) || 2
  return desktopCount
}

interface WidgetCardSliderProps<T> {
  items: T[]
  renderCard: (item: T) => React.ReactNode
  getKey: (item: T) => string | number
  /** Owner-configured cards-per-view on desktop (1-6) — tablet/mobile are fixed (2/1). */
  desktopCardsPerView: number
}

// Always advances by exactly one card regardless of how many are visible at
// once (explicit product requirement — a "page-at-a-time" grid read badly
// here since the catalog rarely divides evenly into full pages). Card width
// is measured in px (not %) so the translateX math stays exact regardless of
// gap/rounding — see resolveCardsPerView for why this reads container width,
// not viewport width.
export function WidgetCardSlider<T>({ items, renderCard, getKey, desktopCardsPerView }: WidgetCardSliderProps<T>) {
  const { ref, width: containerWidth } = useElementSize()
  const [page, setPage] = useState(0)

  const cardsPerView = resolveCardsPerView(containerWidth, desktopCardsPerView)
  const maxPage = Math.max(items.length - cardsPerView, 0)
  const clampedPage = Math.min(page, maxPage)
  const cardWidth = containerWidth > 0 ? (containerWidth - GAP * (cardsPerView - 1)) / cardsPerView : 0
  const canGoPrev = clampedPage > 0
  const canGoNext = clampedPage < maxPage

  return (
    <Box ref={ref} pos="relative">
      <Box style={{ overflow: 'hidden' }}>
        <Group
          gap={GAP}
          wrap="nowrap"
          align="stretch"
          style={{
            transform: `translateX(-${clampedPage * (cardWidth + GAP)}px)`,
            transition: 'transform 280ms ease',
          }}
        >
          {items.map((item) => (
            <Box key={getKey(item)} style={{ flex: `0 0 ${cardWidth}px`, minWidth: 0 }}>
              {renderCard(item)}
            </Box>
          ))}
        </Group>
      </Box>

      {(canGoPrev || canGoNext) && (
        <>
          <ActionIcon
            variant="filled"
            color="dark"
            radius="xl"
            size="md"
            aria-label="prev"
            className="widget-icon-button"
            disabled={!canGoPrev}
            style={{
              position: 'absolute',
              top: '50%',
              left: -14,
              ['--widget-icon-base-transform' as string]: 'translateY(-50%)',
              opacity: canGoPrev ? undefined : 0,
              pointerEvents: canGoPrev ? undefined : 'none',
            }}
            onClick={() => setPage((p) => Math.max(p - 1, 0))}
          >
            <IconChevronLeft size={16} />
          </ActionIcon>
          <ActionIcon
            variant="filled"
            color="dark"
            radius="xl"
            size="md"
            aria-label="next"
            className="widget-icon-button"
            disabled={!canGoNext}
            style={{
              position: 'absolute',
              top: '50%',
              right: -14,
              ['--widget-icon-base-transform' as string]: 'translateY(-50%)',
              opacity: canGoNext ? undefined : 0,
              pointerEvents: canGoNext ? undefined : 'none',
            }}
            onClick={() => setPage((p) => Math.min(p + 1, maxPage))}
          >
            <IconChevronRight size={16} />
          </ActionIcon>
        </>
      )}
    </Box>
  )
}
