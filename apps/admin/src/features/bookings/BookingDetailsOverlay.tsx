import { Modal, Popover } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { BookingDetailsPopover } from './BookingDetailsPopover'

interface BookingDetailsOverlayProps {
  bookingId: number
  opened: boolean
  onOpenedChange: (opened: boolean) => void
  target: ReactNode
  initialDatesRangeOverride?: [string, string] | null
  onDatesRangeOverrideConsumed?: () => void
}

// Shared by the dashboard chessboard's BookingBlock and the bookings list
// page's BookingDetailsTrigger — on desktop, booking details still open in
// the existing anchored Popover; on mobile that popover had no reliable
// size/position (could render off-screen or get clipped by the viewport)
// and no way to close it besides tapping outside, so it becomes a real
// Modal instead: fixed height, its own scroll, a proper close button.
export function BookingDetailsOverlay({
  bookingId,
  opened,
  onOpenedChange,
  target,
  initialDatesRangeOverride,
  onDatesRangeOverrideConsumed,
}: BookingDetailsOverlayProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')
  // Only relevant on desktop — nested Modals (payment/dates/guests/...)
  // portal outside the Popover's own DOM subtree, so a click inside one
  // would otherwise read as "outside" and close this popover out from
  // under the user. A mobile Modal doesn't have this problem: nested
  // Modals stack on top of it with their own overlay, no click-outside
  // conflict to suppress.
  const [childModalOpen, setChildModalOpen] = useState(false)

  if (isMobile) {
    return (
      <>
        {target}
        <Modal
          opened={opened}
          onClose={() => onOpenedChange(false)}
          title={t('bookings.details.title')}
          size="100%"
          styles={{
            content: { height: '85dvh', maxHeight: '85dvh', display: 'flex', flexDirection: 'column' },
            body: { flex: 1, overflowY: 'auto' },
          }}
        >
          <BookingDetailsPopover
            bookingId={bookingId}
            opened={opened}
            initialDatesRangeOverride={initialDatesRangeOverride}
            onDatesRangeOverrideConsumed={onDatesRangeOverrideConsumed}
            fullWidth
          />
        </Modal>
      </>
    )
  }

  return (
    <Popover
      opened={opened}
      onChange={onOpenedChange}
      withArrow
      position="bottom-start"
      shadow="md"
      trapFocus
      closeOnClickOutside={!childModalOpen}
      zIndex={150}
    >
      <Popover.Target>{target}</Popover.Target>
      <Popover.Dropdown>
        <BookingDetailsPopover
          bookingId={bookingId}
          opened={opened}
          onModalStateChange={setChildModalOpen}
          initialDatesRangeOverride={initialDatesRangeOverride}
          onDatesRangeOverrideConsumed={onDatesRangeOverrideConsumed}
        />
      </Popover.Dropdown>
    </Popover>
  )
}
