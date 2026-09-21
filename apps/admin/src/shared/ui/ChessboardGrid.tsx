import { Box } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { ReactNode } from 'react'
import { getNowLineOffsetPx } from '../utils/date'

// Сетка в стиле электронной таблицы с ОБЕИМИ прилипающими: строкой заголовка (даты)
// и первым столбцом (названия юнитов/категорий), прокручивающаяся внутри собственного
// ограниченного контейнера `overflow: auto` — намеренно не переиспользует паттерн
// sticky уровня страницы из listGrid.ts, так как тот прилипает относительно
// страницы/app-shell, а не локального контейнера прокрутки. Обычные строки
// `display: grid` (без <table>), в соответствии с задокументированным во всём
// приложении избеганием бага sticky-позиционирования overflow-x/overflow-y
// у Table.ScrollContainer.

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
  // В какой IANA-зоне вычисляется "сегодня"/линия текущего времени — по умолчанию
  // берётся системная зона зрителя, чтобы существующим местам вызова не нужно было
  // её передавать.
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
  // Без явной ширины блочная строка (display:grid, width:auto) сжимается до
  // видимой в viewport ширины своего контейнера прокрутки и просто позволяет
  // своим grid-трекам видимо переполняться — она никогда фактически не растёт,
  // чтобы вместить их. Это ломает `position: sticky; left: 0` (её containing block,
  // сама строка, не выходит за пределы первого «экрана», поэтому прилипание
  // перестаёт работать при дальнейшей прокрутке) и `right: 0` у оверлея бронирования
  // (привязанного к тому же слишком узкому блоку). Закрепление ширины каждой строки
  // на полную сумму треков исправляет оба случая.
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
