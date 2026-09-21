import { useState, type ReactNode } from 'react'
import { BookingDetailsOverlay } from './BookingDetailsOverlay'

interface BookingDetailsTriggerProps {
  bookingId: number
  children: ReactNode
}

// Открывает тот же overlay с деталями/действиями брони, что и блок шахматки
// из BookingBlock.tsx — вынесено сюда, чтобы страница списка броней могла
// открывать его из обычной строки, не дублируя это управление состоянием.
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
