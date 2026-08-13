import { Box, Text } from '@mantine/core'
import { createPortal } from 'react-dom'
import { getBookingStatusBackground, getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { currencySymbol, formatNumber } from '../../shared/utils/currency'
import type { ChessboardDragState } from './chessboardDragTypes'

interface ChessboardDragPreviewProps {
  drag: ChessboardDragState
}

// Rendered via a document.body portal (position: fixed, viewport
// coordinates) rather than in-place inside the dragged block's own row —
// that row's own overlay wrapper is an isolated stacking context (see
// ChessboardGrid), so anything absolutely-positioned past its own vertical
// bounds would render UNDER whichever row comes after it in the DOM, not
// visibly on top the way a drag preview needs to while crossing rows.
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
        // Below Mantine's own modal z-index (--mantine-z-index-modal: 200) —
        // once dropped, the confirmation modal opens on top of this preview
        // rather than the other way around, but still above the plain
        // chessboard grid content (z-index up to ~10) while dragging.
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
