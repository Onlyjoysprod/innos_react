import { Box, Popover, Text } from '@mantine/core'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getBookingStatusBackground, getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { currencySymbol, formatNumber } from '../../shared/utils/currency'
import { addDays, daysBetween } from '../../shared/utils/date'
import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'
import { BookingDetailsPopover } from './BookingDetailsPopover'

interface BookingBlockProps {
  block: BookingBlockData
  cellWidth: number
  // Adjacent bookings in the same unit row (already sorted by position —
  // see DashboardChessboard's blocks.map), used to stop a drag right at the
  // edge of what a real booking creation would ever accept, instead of
  // letting the user drag into an overlap and only finding out once
  // EditDatesModal/the backend rejects it. Undefined at either end of the row.
  neighborBefore?: BookingBlockData
  neighborAfter?: BookingBlockData
}

const RESIZE_HANDLE_WIDTH = 10

type DragState = { edge: 'start' | 'end'; deltaDays: number } | null

export function BookingBlock({ block, cellWidth, neighborBefore, neighborAfter }: BookingBlockProps) {
  const { t } = useTranslation()
  const [opened, setOpened] = useState(false)
  const [childModalOpen, setChildModalOpen] = useState(false)
  const [drag, setDrag] = useState<DragState>(null)
  // Set on drag release, consumed once by BookingDetailsPopover (opens
  // EditDatesModal pre-filled with this range instead of the booking's
  // stored one — see its own prop doc comment for why dragging no longer
  // PATCHes directly).
  const [pendingDatesRange, setPendingDatesRange] = useState<[string, string] | null>(null)
  const canResize = block.status !== 'completed' && block.status !== 'canceled'

  // Mirrors bookings/utils.py is_available_for_dates' own turnover-day rule:
  // a same-day turnover is fine UNLESS the neighbor holding that boundary day
  // has an approved early check-in (arriving neighbor) / late checkout
  // (departing neighbor) — in which case the room is genuinely still/already
  // occupied that whole day. arrivalCutoff/departureCutoff already encode
  // exactly this (see bookingBlocks.ts) — false means "full cell", i.e. the
  // neighbor holds that entire day. Real (non-turnover) night overlap is
  // always blocked regardless, which falls out of the same bound.
  const clampDeltaDays = (rawDelta: number, edge: 'start' | 'end'): number => {
    if (edge === 'start') {
      if (rawDelta >= 0 || !neighborBefore) return rawDelta
      const earliestCheckIn = neighborBefore.departureCutoff
        ? neighborBefore.checkOut
        : addDays(neighborBefore.checkOut, 1)
      const minDelta = Math.min(daysBetween(block.checkIn, earliestCheckIn), 0)
      return Math.max(rawDelta, minDelta)
    }
    if (rawDelta <= 0 || !neighborAfter) return rawDelta
    const latestCheckOut = neighborAfter.arrivalCutoff ? neighborAfter.checkIn : addDays(neighborAfter.checkIn, -1)
    const maxDelta = Math.max(daysBetween(block.checkOut, latestCheckOut), 0)
    return Math.min(rawDelta, maxDelta)
  }

  const handlePointerDown = (edge: 'start' | 'end') => (event: React.PointerEvent) => {
    event.stopPropagation()
    const startX = event.clientX

    const onMove = (moveEvent: PointerEvent) => {
      const deltaDays = clampDeltaDays(Math.round((moveEvent.clientX - startX) / cellWidth), edge)
      setDrag({ edge, deltaDays })
    }

    const onUp = (upEvent: PointerEvent) => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      const deltaDays = clampDeltaDays(Math.round((upEvent.clientX - startX) / cellWidth), edge)
      setDrag(null)

      // A mouseup always synthesizes a "click" on whatever element is under
      // the cursor at that moment — this pointerdown's own stopPropagation
      // doesn't touch that separate, later event at all. Without this, that
      // click reaches whatever's under the cursor at release: this same
      // block's own onClick (instantly re-toggling the popover we're about
      // to open below, or closing it), a completely different booking's, or
      // an empty cell's — one swallowed click, capture phase so it can't
      // reach ANY handler, is the standard fix for this class of bug.
      const suppressNextClick = (clickEvent: MouseEvent) => {
        clickEvent.stopPropagation()
        clickEvent.preventDefault()
      }
      document.addEventListener('click', suppressNextClick, { capture: true, once: true })

      if (deltaDays === 0) return

      const nextCheckIn = edge === 'start' ? addDays(block.checkIn, deltaDays) : block.checkIn
      const nextCheckOut = edge === 'end' ? addDays(block.checkOut, deltaDays) : block.checkOut
      if (daysBetween(nextCheckIn, nextCheckOut) < 1) return

      setPendingDatesRange([nextCheckIn, nextCheckOut])
      setOpened(true)
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp, { once: true })
  }

  let startIndex = block.startIndex
  let endIndex = block.endIndex
  if (drag) {
    if (drag.edge === 'start') startIndex += drag.deltaDays
    else endIndex += drag.deltaDays
    if (startIndex > endIndex) startIndex = endIndex
  }

  // Block only occupies half of its arrival/departure cell (the other half
  // belongs to whoever else is checking out/in that same day) — see the
  // arrivalCutoff/departureCutoff doc comment in bookingBlocks.ts.
  const arrivalOffset = block.arrivalCutoff ? cellWidth / 2 : 0
  const departureOffset = block.departureCutoff ? cellWidth / 2 : 0
  const left = startIndex * cellWidth + arrivalOffset
  const width = (endIndex - startIndex + 1) * cellWidth + departureOffset - arrivalOffset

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
    <Popover
      opened={opened}
      onChange={setOpened}
      withArrow
      position="bottom-start"
      shadow="md"
      trapFocus
      // Closes on outside click as normal, EXCEPT while a nested Modal
      // (payment/dates/guest-data) is open — those portal outside this
      // Popover's own DOM subtree, so a click inside one would otherwise
      // read as "outside" and close this popover out from under the user.
      closeOnClickOutside={!childModalOpen}
      // Mantine's own defaults put Popover (300) *above* Modal (200) — fine
      // normally, but this popover hosts action buttons that open Modals
      // (payment/dates/guest-data) which then need to sit on top of it, not
      // under it. Dropping below Modal's default instead of bumping every
      // nested Modal's zIndex keeps those Modals' own internal popovers
      // (Select/DateInput dropdowns, still at the default 300) correctly
      // stacked above their own Modal.
      zIndex={150}
    >
      <Popover.Target>
        <Box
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
            padding: `0 ${canResize ? RESIZE_HANDLE_WIDTH + 2 : 8}px`,
            cursor: 'pointer',
            pointerEvents: 'auto',
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
          }}
        >
          {canResize && (
            <Box
              onPointerDown={handlePointerDown('start')}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: RESIZE_HANDLE_WIDTH,
                cursor: 'ew-resize',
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
          {canResize && (
            <Box
              onPointerDown={handlePointerDown('end')}
              style={{
                position: 'absolute',
                right: 0,
                top: 0,
                bottom: 0,
                width: RESIZE_HANDLE_WIDTH,
                cursor: 'ew-resize',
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
      </Popover.Target>
      <Popover.Dropdown>
        <BookingDetailsPopover
          bookingId={block.bookingId}
          opened={opened}
          onModalStateChange={setChildModalOpen}
          initialDatesRangeOverride={pendingDatesRange}
          onDatesRangeOverrideConsumed={() => setPendingDatesRange(null)}
        />
      </Popover.Dropdown>
    </Popover>
  )
}
