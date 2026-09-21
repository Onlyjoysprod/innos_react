import { Box, Text } from '@mantine/core'
import { createPortal } from 'react-dom'
import { getBookingStatusBackground, getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { currencySymbol, formatNumber } from '../../shared/utils/currency'
import type { ChessboardDragState } from './chessboardDragTypes'

interface ChessboardDragPreviewProps {
  drag: ChessboardDragState
}

// Рендерится через портал document.body (position: fixed, координаты
// вьюпорта), а не на месте внутри собственной строки перетаскиваемого блока
// — обёртка-overlay этой строки — изолированный stacking context (см.
// ChessboardGrid), поэтому всё, что абсолютно спозиционировано за её
// собственными вертикальными границами, отрендерилось бы ПОД той строкой,
// что идёт следующей в DOM, а не видимо поверх, как это нужно превью drag
// при пересечении строк.
export function ChessboardDragPreview({ drag }: ChessboardDragPreviewProps) {
  const { block, leftPx, topPx, widthPx, heightPx } = drag
  const paidAmount = (block.paidAmount ?? 0) + (block.serviceFeePaidAmount ?? 0)
  const fullyPaid = block.totalPrice != null && paidAmount >= block.totalPrice
  const symbol = currencySymbol(block.currency)
  const priceText =
    block.totalPrice == null
      ? null
      : fullyPaid
        ? `${formatNumber(block.totalPrice)}${symbol ? ` ${symbol}` : ''}`
        : `${formatNumber(paidAmount)}/${formatNumber(block.totalPrice)}${symbol ? ` ${symbol}` : ''}`

  return createPortal(
    <Box
      style={{
        position: 'fixed',
        left: leftPx,
        top: topPx,
        width: widthPx,
        height: heightPx,
        // Ниже собственного z-index модалок Mantine (--mantine-z-index-modal:
        // 200) — после drop модалка подтверждения открывается поверх этого
        // превью, а не наоборот, но всё же выше обычного контента сетки
        // шахматки (z-index до ~10) во время drag.
        zIndex: 150,
        pointerEvents: 'none',
        userSelect: 'none',
        backgroundColor: getBookingStatusBackground(getBookingStatusColorName(block.status, block.amountDue)),
        borderRadius: 4,
        display: 'flex',
        alignItems: 'center',
        padding: '0 8px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.28), 0 0 0 1px var(--mantine-color-default-border)',
      }}
    >
      <Text size="xs" fw={500} truncate style={{ flex: '1 1 auto', minWidth: 0 }}>
        {block.guestName}
      </Text>
      {priceText && (
        <Text size="xs" fw={600} c={fullyPaid ? 'green' : undefined} style={{ flexShrink: 0, marginLeft: 4 }}>
          {priceText}
        </Text>
      )}
    </Box>,
    document.body,
  )
}
