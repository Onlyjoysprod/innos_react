import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'

// Handed from BookingBlock's pointerdown to useChessboardDrag (owned by
// DashboardChessboard) at the very start of a gesture — a full snapshot,
// not a live reference, since the originating BookingBlock instance may
// itself unmount mid-drag (e.g. the visible month changes and this
// booking's original days are no longer in the newly-fetched occupancy).
export interface DragGestureStart {
  kind: 'resize' | 'move'
  /** Only set for kind: 'resize' — which edge is being dragged. */
  edge?: 'start' | 'end'
  block: BookingBlockData
  unitId: number
  neighborBefore?: BookingBlockData
  neighborAfter?: BookingBlockData
  originRect: DOMRect
  startClientX: number
  startClientY: number
  cellWidth: number
}

// Live drag state, updated on every pointermove and read by both the
// floating preview and (once dropped) the confirmation modal.
export interface ChessboardDragState extends DragGestureStart {
  deltaDays: number
  targetUnitId: number
  leftPx: number
  topPx: number
  widthPx: number
  heightPx: number
}
