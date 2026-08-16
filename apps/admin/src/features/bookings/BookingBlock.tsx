import { Box, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getBookingStatusBackground, getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { currencySymbol, formatNumber } from '../../shared/utils/currency'
import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'
import { BookingDetailsOverlay } from './BookingDetailsOverlay'
import type { DragGestureStart } from './chessboardDragTypes'

interface BookingBlockProps {
  block: BookingBlockData
  unitId: number
  cellWidth: number
  // Adjacent bookings in the same unit row (already sorted by position —
  // see DashboardChessboard's blocks.map), used to stop a drag right at the
  // edge of what a real booking creation would ever accept, instead of
  // letting the user drag into an overlap and only finding out once
  // EditDatesModal/the backend rejects it. Undefined at either end of the row.
  neighborBefore?: BookingBlockData
  neighborAfter?: BookingBlockData
  // True while THIS booking is the one being resized/moved — the live drag
  // state lives one level up now (DashboardChessboard, see
  // useChessboardDrag), specifically so it survives a month switch mid-drag
  // even if this particular row/instance disappears from the newly-fetched
  // month's occupancy data. This instance just hides itself while that's
  // going on; the drag hook renders its own floating preview instead.
  isDragSource: boolean
  onDragStart: (gesture: DragGestureStart) => void
}

const DESKTOP_HANDLE_WIDTH = 10
const MOBILE_HANDLE_WIDTH = 22
const DESKTOP_TOP_HANDLE_HEIGHT = 7
const MOBILE_TOP_HANDLE_HEIGHT = 14

export function BookingBlock({
  block,
  unitId,
  cellWidth,
  neighborBefore,
  neighborAfter,
  isDragSource,
  onDragStart,
}: BookingBlockProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')
  const [opened, setOpened] = useState(false)
  // awaiting_payment mirrors BookingDetailsPopover's own canEdit gate — the
  // backend hard-blocks changing a booking that's mid-flight on an
  // already-launched payment, so there's nothing a resize/move here could
  // ever save successfully.
  const canDrag = block.status !== 'completed' && block.status !== 'canceled' && block.status !== 'awaiting_payment'

  const arrivalOffset = block.arrivalCutoff ? cellWidth / 2 : 0
  const departureOffset = block.departureCutoff ? cellWidth / 2 : 0
  const left = block.startIndex * cellWidth + arrivalOffset
  const width = (block.endIndex - block.startIndex + 1) * cellWidth + departureOffset - arrivalOffset

  // Side handles must never eat more than half the block between them (each
  // capped at a quarter width, min 6px) — otherwise a thick mobile handle on
  // a short 1-2 day booking would swallow the whole block, leaving no room
  // to grab the top (move) strip at all.
  const rawHandleWidth = isMobile ? MOBILE_HANDLE_WIDTH : DESKTOP_HANDLE_WIDTH
  const handleWidth = Math.min(rawHandleWidth, Math.max(Math.floor(width / 4), 6))
  const topHandleHeight = isMobile ? MOBILE_TOP_HANDLE_HEIGHT : DESKTOP_TOP_HANDLE_HEIGHT

  // Reads the block's own rect via a DOM query keyed off data-booking-block
  // instead of a ref — a ref read here (even one only reachable through this
  // handler, never during render itself) trips react-hooks/refs, since a
  // closure created during render that CAN read ref.current isn't
  // statically distinguishable from one that does so during render.
  const startDrag = (kind: 'resize' | 'move', edge?: 'start' | 'end') => (event: React.PointerEvent) => {
    event.stopPropagation()
    // Belt-and-suspenders alongside userSelect: none on the block itself —
    // without this a mousedown-drag can still kick off native text
    // selection (or an image/element drag) in some browsers before the CSS
    // property is even consulted.
    event.preventDefault()
    // Without capture, releasing the button/finger outside this element (or
    // outside the window entirely) can leave the drag's document-level
    // pointerup listener waiting forever — capture guarantees pointerup/
    // pointercancel for this pointerId keep firing (and bubbling to
    // document, where useChessboardDrag listens) no matter where the
    // release happens. Best-effort only: some browsers/situations reject it
    // (e.g. no live OS-level pointer press behind this pointerId), and the
    // document-level listeners below are the real mechanism regardless —
    // losing capture just means losing the extra release-outside-the-window
    // safety net, not the drag itself.
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // ignore — see comment above
    }
    const blockEl = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-booking-block]')
    const originRect = blockEl?.getBoundingClientRect()
    if (!originRect) return
    onDragStart({
      kind,
      edge,
      block,
      unitId,
      neighborBefore,
      neighborAfter,
      originRect,
      startClientX: event.clientX,
      startClientY: event.clientY,
      cellWidth,
    })
  }

  // paid_amount (manual) and service_fee_paid_amount are separate backend
  // fields now (different money — owner's own vs the platform's service fee),
  // but this compact cell only has room for one paid/total ratio, so they're
  // summed here purely for that quick-glance display.
  const paidAmount = (block.paidAmount ?? 0) + (block.serviceFeePaidAmount ?? 0)
  const fullyPaid = block.totalPrice != null && paidAmount >= block.totalPrice
  const symbol = currencySymbol(block.currency)
  const priceText =
    block.totalPrice == null
      ? null
      : fullyPaid
        ? `${formatNumber(block.totalPrice)}${symbol ? ` ${symbol}` : ''}`
        : `${formatNumber(paidAmount)}/${formatNumber(block.totalPrice)}${symbol ? ` ${symbol}` : ''}`

  return (
    <BookingDetailsOverlay
      bookingId={block.bookingId}
      opened={opened}
      onOpenedChange={setOpened}
      target={
        <Box
          data-booking-block
          onClick={() => setOpened((v) => !v)}
          style={{
            position: 'absolute',
            top: 3,
            bottom: 3,
            left,
            width,
            backgroundColor: getBookingStatusBackground(getBookingStatusColorName(block.status, block.amountDue)),
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            padding: `0 ${canDrag ? handleWidth + 2 : 8}px`,
            cursor: 'pointer',
            pointerEvents: isDragSource ? 'none' : 'auto',
            opacity: isDragSource ? 0 : 1,
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
            // Without this, holding the mouse down anywhere on the block
            // (guest name text especially) starts a native text selection
            // instead of/alongside our own pointer-drag — inherited by the
            // handles and the guest-name/price Text children below.
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          {canDrag && (
            <Box
              onPointerDown={startDrag('move')}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: topHandleHeight,
                cursor: 'grab',
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Box
                style={{
                  width: isMobile ? 28 : 18,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  pointerEvents: 'none',
                }}
              />
            </Box>
          )}
          {canDrag && (
            <Box
              onPointerDown={startDrag('resize', 'start')}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: handleWidth,
                cursor: 'ew-resize',
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Box
                style={{
                  width: 3,
                  height: '55%',
                  borderRadius: 2,
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  pointerEvents: 'none',
                }}
              />
            </Box>
          )}
          <Text size="xs" fw={500} truncate style={{ flex: '1 1 auto', minWidth: 0 }}>
            {block.guestName || t('bookings.details.noGuest')}
          </Text>
          {priceText && (
            <Text size="xs" fw={600} c={fullyPaid ? 'green' : undefined} style={{ flexShrink: 0, marginLeft: 4 }}>
              {priceText}
            </Text>
          )}
          {block.guestsNeedReconciliation && (
            <Box
              // Mirrors the orange "Гости не сверены" text in
              // BookingDetailsPopover — a small mark centered at the bottom
              // edge so unreconciled bookings are spottable straight from
              // the chessboard, without opening the popover.
              style={{
                position: 'absolute',
                bottom: 1,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: 'var(--mantine-color-orange-6)',
                boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.25)',
                pointerEvents: 'none',
              }}
            />
          )}
          {canDrag && (
            <Box
              onPointerDown={startDrag('resize', 'end')}
              style={{
                position: 'absolute',
                right: 0,
                top: 0,
                bottom: 0,
                width: handleWidth,
                cursor: 'ew-resize',
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Box
                style={{
                  width: 3,
                  height: '55%',
                  borderRadius: 2,
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  pointerEvents: 'none',
                }}
              />
            </Box>
          )}
        </Box>
      }
    />
  )
}
