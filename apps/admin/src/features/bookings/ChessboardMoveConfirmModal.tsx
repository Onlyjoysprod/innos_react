import { Center, Loader, Modal } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { useBooking } from './api'
import { EditDatesModal } from './EditDatesModal'
import type { PendingBookingMove } from './useChessboardDrag'

interface ChessboardMoveConfirmModalProps {
  pendingMove: PendingBookingMove
  onClose: () => void
}

// У drag-and-drop на шахматке нет естественного элемента-якоря для Popover —
// строка/блок, начавшие жест, могут вообще уже не быть на экране, если drag
// пересёк границу месяца — поэтому это всегда обычный Modal, в отличие от
// потока клик-для-просмотра (BookingDetailsOverlay), который на десктопе
// всё ещё использует Popover, заякоренный на сам блок.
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
