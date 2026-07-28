import { Popover } from '@mantine/core'
import { useState, type ReactNode } from 'react'
import { BookingDetailsPopover } from './BookingDetailsPopover'

interface BookingDetailsTriggerProps {
  bookingId: number
  children: ReactNode
}

// Same Popover(+nested-Modal z-index/click-outside handling) wiring as
// BookingBlock.tsx's chessboard block — factored out here so the bookings
// list page can open the exact same details/actions popover from a plain row
// instead of duplicating this state management.
export function BookingDetailsTrigger({ bookingId, children }: BookingDetailsTriggerProps) {
  const [opened, setOpened] = useState(false)
  const [childModalOpen, setChildModalOpen] = useState(false)

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      withArrow
      position="bottom-start"
      shadow="md"
      trapFocus
      closeOnClickOutside={!childModalOpen}
      zIndex={150}
    >
      <Popover.Target>
        <div onClick={() => setOpened((v) => !v)} style={{ cursor: 'pointer' }}>
          {children}
        </div>
      </Popover.Target>
      <Popover.Dropdown>
        <BookingDetailsPopover bookingId={bookingId} opened={opened} onModalStateChange={setChildModalOpen} />
      </Popover.Dropdown>
    </Popover>
  )
}
