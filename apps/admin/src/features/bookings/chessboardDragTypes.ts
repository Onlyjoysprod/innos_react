import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'

// Передаётся из pointerdown в BookingBlock в useChessboardDrag (владелец —
// DashboardChessboard) в самом начале жеста — это полный снапшот, а не
// живая ссылка, поскольку сам исходный экземпляр BookingBlock может
// размонтироваться посреди перетаскивания (например, видимый месяц
// меняется, и исходные дни этого бронирования больше не входят во вновь
// полученную occupancy).
export interface DragGestureStart {
  kind: 'resize' | 'move'
  /** Задаётся только для kind: 'resize' — какой край перетаскивается. */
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

// Живое состояние перетаскивания, обновляется при каждом pointermove и
// читается как плавающим превью, так и (после отпускания) модалкой
// подтверждения.
export interface ChessboardDragState extends DragGestureStart {
  deltaDays: number
  targetUnitId: number
  leftPx: number
  topPx: number
  widthPx: number
  heightPx: number
}
