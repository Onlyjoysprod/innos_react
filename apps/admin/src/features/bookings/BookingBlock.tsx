import { Box, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useEffect, useRef, useState } from 'react'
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
// A move-drag no longer needs a dedicated top strip to grab — press-and-hold
// ANYWHERE on the block body (outside the side resize handles) for this long
// starts it; anything shorter than this, released with less than
// TAP_MOVE_THRESHOLD_PX of movement, is a plain tap that opens the details
// overlay instead. A pointer that moves past the threshold before the hold
// fires is neither — it's read as the start of a scroll gesture (the
// chessboard grid natively pans under a touch), so the pending press is
// dropped without opening anything or starting a drag.
const LONG_PRESS_MS = 300
const TAP_MOVE_THRESHOLD_PX = 8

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

  // Reads the block's own rect via a DOM query keyed off data-booking-block
  // instead of a ref — a ref read here (even one only reachable through this
  // handler, never during render itself) trips react-hooks/refs, since a
  // closure created during render that CAN read ref.current isn't
  // statically distinguishable from one that does so during render.
  const beginDrag = (kind: 'resize' | 'move', edge: 'start' | 'end' | undefined, targetEl: HTMLElement, clientX: number, clientY: number) => {
    const blockEl = targetEl.closest<HTMLElement>('[data-booking-block]')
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
      startClientX: clientX,
      startClientY: clientY,
      cellWidth,
    })
  }

  // Resize handles (the side strips below) stay instant-grab, no hold delay
  // — they're already a small, deliberate hit target, unlike the move
  // gesture below which now lives on the whole block body.
  const startResizeDrag = (edge: 'start' | 'end') => (event: React.PointerEvent) => {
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
    beginDrag('resize', edge, event.currentTarget as HTMLElement, event.clientX, event.clientY)
  }

  // Long-press-to-move / tap-to-open. Tracked via document-level listeners
  // (like useChessboardDrag's own gesture, once actually dragging) rather
  // than React's onPointerMove/Up on this element — a fast swipe can carry
  // the pointer clean off the block before the next move event fires, and
  // once that happens (without setPointerCapture, which deliberately isn't
  // set yet during the pending/undecided phase) THIS element stops receiving
  // pointer events entirely, since they're hit-tested to whatever's now
  // under the pointer. A document listener keeps receiving them regardless,
  // so the pending press still gets cancelled correctly.
  const pressRef = useRef<{ pointerId: number; cancel: () => void } | null>(null)

  useEffect(() => () => pressRef.current?.cancel(), [])

  // Deliberately does NOT preventDefault/stopPropagation here (contrast
  // startResizeDrag above) — the whole point is to let the browser's native
  // touch-scroll gesture compete with the hold timer. If the pointer moves
  // past TAP_MOVE_THRESHOLD_PX before the timer fires, the move listener
  // below cancels the pending press and gets out of the way, so a normal
  // swipe-to-scroll starting on top of a booking still scrolls the grid.
  const handlePointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (pressRef.current) return
    const pointerId = event.pointerId
    const startX = event.clientX
    const startY = event.clientY
    const targetEl = event.currentTarget as HTMLElement
    let timer: ReturnType<typeof setTimeout> | null = null

    const removeListeners = () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onCancel)
    }
    const cancel = () => {
      if (timer != null) clearTimeout(timer)
      removeListeners()
      pressRef.current = null
    }

    function onMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId) return
      if (
        Math.abs(moveEvent.clientX - startX) > TAP_MOVE_THRESHOLD_PX ||
        Math.abs(moveEvent.clientY - startY) > TAP_MOVE_THRESHOLD_PX
      ) {
        cancel()
      }
    }
    function onUp(upEvent: PointerEvent) {
      if (upEvent.pointerId !== pointerId) return
      cancel()
      setOpened((v) => !v)
    }
    function onCancel(cancelEvent: PointerEvent) {
      if (cancelEvent.pointerId !== pointerId) return
      cancel()
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onCancel)

    if (canDrag) {
      timer = setTimeout(() => {
        removeListeners()
        pressRef.current = null
        try {
          targetEl.setPointerCapture(pointerId)
        } catch {
          // ignore — see startResizeDrag's own comment on this
        }
        beginDrag('move', undefined, targetEl, startX, startY)
      }, LONG_PRESS_MS)
    }

    pressRef.current = { pointerId, cancel }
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
          onPointerDown={handlePointerDown}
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
            cursor: canDrag ? 'grab' : 'pointer',
            pointerEvents: isDragSource ? 'none' : 'auto',
            opacity: isDragSource ? 0 : 1,
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
            // Without this, holding the mouse down anywhere on the block
            // (guest name text especially) starts a native text selection
            // instead of/alongside our own pointer-drag — inherited by the
            // handles and the guest-name/price Text children below.
            userSelect: 'none',
            WebkitUserSelect: 'none',
            // Confirmed on a real device: setPointerCapture (called once the
            // hold timer fires) does NOT reclaim a touch gesture the browser
            // has already committed to native scrolling — that decision
            // happens at the compositor level, before any of our JS even
            // runs, as soon as the finger moves at all while touch-action
            // permits panning. 'none' takes this element out of native
            // gesture recognition entirely from the very first touch, so our
            // own pointerdown/move/timer logic (handlePointerDown below) is
            // the sole authority on hold-vs-tap — the trade-off (standard
            // for mobile drag targets) is that a scroll swipe can no longer
            // START on top of a draggable booking; it still works starting
            // from an empty cell or the row/header chrome. Left at the
            // default everywhere a booking can't be dragged anyway (no timer
            // ever runs there — see handlePointerDown), so those keep acting
            // as an ordinary scrollable tap target.
            touchAction: canDrag ? 'none' : undefined,
          }}
        >
          {canDrag && (
            <Box
              onPointerDown={startResizeDrag('start')}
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
              onPointerDown={startResizeDrag('end')}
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
