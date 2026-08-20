// Shared "occupied day" shape — matches both the rate-plan calendar's
// per-day `occupied` field and the dashboard's occupancy-endpoint days.
export interface OccupiedDay {
  booking_id?: number
  guest_name?: string | null
  check_in?: string
  check_out?: string
  status?: string
  total_price?: number
  paid_amount?: number
  service_fee_paid_amount?: number
  amount_due?: number
  currency?: string
  guests_need_reconciliation?: boolean
  requested_early_checkin?: boolean
  requested_late_checkout?: boolean
}

export interface BookingBlock {
  bookingId: number
  guestName: string
  checkIn: string
  checkOut: string
  status: string
  totalPrice: number | undefined
  paidAmount: number | undefined
  serviceFeePaidAmount: number | undefined
  amountDue: number | undefined
  currency: string | undefined
  guestsNeedReconciliation: boolean
  startIndex: number
  endIndex: number
  // Occupied days only ever cover the *nights* of a stay (check_in..check_out
  // exclusive) — the arrival and departure day cells are each shared with
  // whoever is checking out/in that same day. So the block itself only
  // renders into HALF of its first and last cell, e.g. a stay 15→18 shows
  // as [half of 15][16][17][half of 18], leaving room for a same-day
  // turnover's block on the other half. These flags say whether that half-cut
  // is actually visible in the current dayKeys window: true whenever the
  // real check_in/check_out date lines up with a rendered day column, false
  // when the run is truncated by the edge of the visible month (arrival/
  // departure happened outside this view) — in that case the block instead
  // fills the full cell so it doesn't show a false half-cut at the boundary.
  // Also false (full cell, correctly) for an approved late checkout: the
  // occupied grid then includes check_out itself (get_occupancy_by_unit),
  // so the run's last day IS check_out — no half-cut there since the guest
  // genuinely still holds the room most of that day. An approved early
  // check-in gets the same full-cell treatment on the arrival side even
  // though the occupied grid doesn't extend for it (get_occupancy_by_unit
  // deliberately adds nothing there — check_in is already the run's first
  // day regardless) — forced via requested_early_checkin below instead.
  arrivalCutoff: boolean
  departureCutoff: boolean
  // The booking's own already-approved early-checkin/late-checkout flags
  // (not derived from position like arrivalCutoff/departureCutoff above) —
  // needed by the chessboard drag code to predict two backend rules that
  // don't otherwise show up in the occupied-day grid at all:
  // is_early_checkin_allowed rejects ANY update to a booking that already
  // has requested_early_checkin, regardless of what changed, if some OTHER
  // booking's check_out now lands exactly on its check_in (irrespective of
  // that other booking's own flags) — and is_late_checkout_allowed mirrors
  // this for requested_late_checkout against another booking's check_in
  // landing on this one's check_out. Both re-validate on every save because
  // the serializer carries the flag forward from the existing instance even
  // when a plain move/resize's payload never touches it.
  requestedEarlyCheckin: boolean
  requestedLateCheckout: boolean
}

// Collapses a row of per-day occupied cells into one block per contiguous
// run of the same booking_id, so the UI can render the guest name once per
// booking instead of once per day. A booking's days are always contiguous
// by construction (check_in..check_out with no gaps), so equal booking_id
// is enough to detect a run — no separate date-adjacency check needed.
export function groupBookingBlocks(
  dayByDate: Record<string, OccupiedDay | null | undefined>,
  dayKeys: string[],
): BookingBlock[] {
  const blocks: BookingBlock[] = []
  let current: BookingBlock | null = null
  let currentEarlyCheckin = false

  const finalize = (block: BookingBlock, earlyCheckin: boolean) => {
    block.arrivalCutoff = dayKeys[block.startIndex] === block.checkIn && !earlyCheckin
    block.departureCutoff = dayKeys[block.endIndex + 1] === block.checkOut
    return block
  }

  for (let index = 0; index < dayKeys.length; index += 1) {
    const occupied = dayByDate[dayKeys[index]]
    if (occupied?.booking_id != null) {
      if (current && current.bookingId === occupied.booking_id) {
        current.endIndex = index
      } else {
        if (current) blocks.push(finalize(current, currentEarlyCheckin))
        currentEarlyCheckin = Boolean(occupied.requested_early_checkin)
        current = {
          bookingId: occupied.booking_id,
          guestName: occupied.guest_name ?? '',
          checkIn: occupied.check_in ?? dayKeys[index],
          checkOut: occupied.check_out ?? dayKeys[index],
          status: occupied.status ?? '',
          totalPrice: occupied.total_price,
          paidAmount: occupied.paid_amount,
          serviceFeePaidAmount: occupied.service_fee_paid_amount,
          amountDue: occupied.amount_due,
          currency: occupied.currency,
          guestsNeedReconciliation: Boolean(occupied.guests_need_reconciliation),
          startIndex: index,
          endIndex: index,
          arrivalCutoff: false,
          departureCutoff: false,
          requestedEarlyCheckin: currentEarlyCheckin,
          requestedLateCheckout: Boolean(occupied.requested_late_checkout),
        }
      }
    } else if (current) {
      blocks.push(finalize(current, currentEarlyCheckin))
      current = null
    }
  }
  if (current) blocks.push(finalize(current, currentEarlyCheckin))

  return blocks
}
