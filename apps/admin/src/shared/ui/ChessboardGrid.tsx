import { Box } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { ReactNode } from 'react'
import { getNowLineOffsetPx } from '../utils/date'

// A spreadsheet-style grid with BOTH a sticky header row (dates) and a
// sticky first column (unit/category names), scrolling inside its own
// bounded `overflow: auto` container — deliberately not reusing the
// page-level sticky pattern from listGrid.ts, since that sticks relative to
// the page/app-shell, not a local scroll box. Plain `display: grid` rows
// (no <table>), consistent with the rest of the app's documented avoidance
// of Table.ScrollContainer's overflow-x/overflow-y sticky-positioning bug.

export interface ChessboardColumn {
  key: string
  label: ReactNode
}

export type ChessboardRow =
  | { type: 'group'; key: string; label: ReactNode }
  | { type: 'item'; key: string; label: ReactNode }

interface ChessboardGridProps {
  columns: ChessboardColumn[]
  rows: ChessboardRow[]
  renderCell: (rowKey: string, columnKey: string) => ReactNode
  renderRowOverlay?: (rowKey: string, cellWidth: number) => ReactNode
  cellWidth?: number
  labelWidth?: number
  maxHeight?: number | string
  // Which IANA zone "today"/the now-line is computed in — defaults to the
  // viewer's own system zone so existing call sites don't need to pass it.
  timeZone?: string
}

export function ChessboardGrid({
  columns,
  rows,
  renderCell,
  renderRowOverlay,
  cellWidth: cellWidthProp,
  labelWidth: labelWidthProp,
  maxHeight = '70vh',
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: ChessboardGridProps) {
  const isMobile = useMediaQuery('(max-width: 48em)')
  const cellWidth = cellWidthProp ?? (isMobile ? 34 : 52)
  const labelWidth = labelWidthProp ?? (isMobile ? 96 : 220)
  const gridTemplateColumns = `${labelWidth}px repeat(${columns.length}, ${cellWidth}px)`
  // Without an explicit width, a block-level row (display:grid, width:auto)
  // shrinks to its scroll container's viewport-visible width and merely lets
  // its grid tracks overflow visibly — it never actually grows to fit them.
  // That breaks `position: sticky; left: 0` (its containing block, the row
  // itself, doesn't extend past the first screenful, so sticking stops
  // working once scrolled further) and `right: 0` on the booking overlay
  // (anchored to that same too-narrow box). Pinning every row's width to the
  // full track total fixes both.
  const totalWidth = labelWidth + columns.length * cellWidth
  const nowLineOffsetPx = getNowLineOffsetPx(
    columns.map((col) => col.key),
    cellWidth,
    labelWidth,
    timeZone,
  )

  return (
    <Box
      data-chessboard-scroll
      style={{
        overflow: 'auto',
        maxHeight,
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-sm)',
      }}
    >
      <Box style={{ position: 'relative' }}>
        {nowLineOffsetPx != null && (
          <Box
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: nowLineOffsetPx,
              width: 2,
              backgroundColor: 'var(--mantine-color-red-6)',
              zIndex: 4,
              pointerEvents: 'none',
            }}
          />
        )}

        <Box
          style={{
            display: 'grid',
            gridTemplateColumns,
            width: totalWidth,
            position: 'sticky',
            top: 0,
            zIndex: 6,
            backgroundColor: 'var(--mantine-color-body)',
          }}
        >
          <Box
            style={{
              position: 'sticky',
              left: 0,
              zIndex: 5,
              backgroundColor: 'var(--mantine-color-body)',
              borderBottom: '1px solid var(--mantine-color-default-border)',
              borderRight: '1px solid var(--mantine-color-default-border)',
            }}
          />
          {columns.map((col, index) => (
            <Box
              key={col.key}
              data-column-key={col.key}
              style={{
                padding: 4,
                textAlign: 'center',
                borderBottom: '1px solid var(--mantine-color-default-border)',
                borderLeft: '1px solid var(--mantine-color-default-border)',
                borderRight: index === columns.length - 1 ? '1px solid var(--mantine-color-default-border)' : undefined,
                fontSize: 'var(--mantine-font-size-xs)',
                fontWeight: 600,
              }}
            >
              {col.label}
            </Box>
          ))}
        </Box>

        {rows.map((row) =>
          row.type === 'group' ? (
            <Box
              key={row.key}
              style={{
                display: 'flex',
                width: totalWidth,
                backgroundColor: 'var(--mantine-color-gray-1)',
                borderBottom: '1px solid var(--mantine-color-default-border)',
              }}
            >
              <Box
                style={{
                  position: 'sticky',
                  left: 0,
                  zIndex: 5,
                  padding: '4px 8px',
                  fontWeight: 600,
                  fontSize: 'var(--mantine-font-size-sm)',
                  whiteSpace: 'nowrap',
                  backgroundColor: 'var(--mantine-color-gray-1)',
                }}
              >
                {row.label}
              </Box>
            </Box>
          ) : (
            <Box
              key={row.key}
              data-row-key={row.key}
              style={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns,
                width: totalWidth,
                borderBottom: '1px solid var(--mantine-color-default-border)',
              }}
            >
              <Box
                style={{
                  position: 'sticky',
                  left: 0,
                  zIndex: 5,
                  backgroundColor: 'var(--mantine-color-body)',
                  padding: '4px 8px',
                  borderRight: '1px solid var(--mantine-color-default-border)',
                  fontSize: 'var(--mantine-font-size-sm)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {row.label}
              </Box>
              {columns.map((col, index) => (
                <Box
                  key={col.key}
                  style={{
                    borderLeft: '1px solid var(--mantine-color-default-border)',
                    borderRight: index === columns.length - 1 ? '1px solid var(--mantine-color-default-border)' : undefined,
                    minHeight: 40,
                  }}
                >
                  {renderCell(row.key, col.key)}
                </Box>
              ))}
              {renderRowOverlay && (
                <Box
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: labelWidth,
                    right: 0,
                    zIndex: 2,
                    pointerEvents: 'none',
                  }}
                >
                  {renderRowOverlay(row.key, cellWidth)}
                </Box>
              )}
            </Box>
          ),
        )}
      </Box>
    </Box>
  )
}
