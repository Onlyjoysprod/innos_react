import { Center, Loader, Modal } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { useBooking } from './api'
import { EditDatesModal } from './EditDatesModal'
import type { PendingBookingMove } from './useChessboardDrag'

interface ChessboardMoveConfirmModalProps {
  pendingMove: PendingBookingMove
  onClose: () => void
}

// A chessboard drag-and-drop has no natural anchor element to Popover
// against — the row/block that started the gesture may not even be on
// screen anymore if the drag crossed a month boundary — so this is always a
// plain Modal, unlike the click-to-view flow (BookingDetailsOverlay), which
// still uses a desktop Popover anchored to the block itself.
export function ChessboardMoveConfirmModal({ pendingMove, onClose }: ChessboardMoveConfirmModalProps) {
  const { t } = useTranslation()
  const { data: booking, isLoading } = useBooking(pendingMove.bookingId)

  if (isLoading || !booking) {
    return (
      <Modal opened onClose={onClose} title={t('bookings.editDatesTitle')}>
        <Center p="md">
          <Loader size="sm" />
        </Center>
      </Modal>
    )
  }

  return (
    <EditDatesModal
      opened
      onClose={onClose}
      bookingId={booking.id}
      unitId={booking.unit}
      checkIn={booking.check_in}
      checkOut={booking.check_out}
      initialRangeOverride={pendingMove.datesOverride}
      initialUnitOverride={pendingMove.unitOverride}
      currentTotalPrice={booking.total_price ?? '0'}
      currency={booking.currency}
      ratePlanId={booking.rate_plan ?? null}
    />
  )
}
