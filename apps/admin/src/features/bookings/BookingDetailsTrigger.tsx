import { useState, type ReactNode } from 'react'
import { BookingDetailsOverlay } from './BookingDetailsOverlay'

interface BookingDetailsTriggerProps {
  bookingId: number
  children: ReactNode
}

// Opens the same booking details/actions overlay as BookingBlock.tsx's
// chessboard block — factored out here so the bookings list page can open it
// from a plain row instead of duplicating this state management.
export function BookingDetailsTrigger({ bookingId, children }: BookingDetailsTriggerProps) {
  const [opened, setOpened] = useState(false)

  return (
    <BookingDetailsOverlay
      bookingId={bookingId}
      opened={opened}
      onOpenedChange={setOpened}
      target={
        <div onClick={() => setOpened((v) => !v)} style={{ cursor: 'pointer' }}>
          {children}
        </div>
      }
    />
  )
}
