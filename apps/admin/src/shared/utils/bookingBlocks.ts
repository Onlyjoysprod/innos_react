// Shared "occupied day" shape — matches both the rate-plan calendar's
// per-day `occupied` field and the dashboard's occupancy-endpoint days.
export interface OccupiedDay {
  booking_id?: number
  guest_name?: string | null
  check_in?: string
  check_out?: string
  status?: string
}

export interface BookingBlock {
  bookingId: number
  guestName: string
  checkIn: string
  checkOut: string
  status: string
  startIndex: number
  endIndex: number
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

  for (let index = 0; index < dayKeys.length; index += 1) {
    const occupied = dayByDate[dayKeys[index]]
    if (occupied?.booking_id != null) {
      if (current && current.bookingId === occupied.booking_id) {
        current.endIndex = index
      } else {
        if (current) blocks.push(current)
        current = {
          bookingId: occupied.booking_id,
          guestName: occupied.guest_name ?? '',
          checkIn: occupied.check_in ?? dayKeys[index],
          checkOut: occupied.check_out ?? dayKeys[index],
          status: occupied.status ?? '',
          startIndex: index,
          endIndex: index,
        }
      }
    } else if (current) {
      blocks.push(current)
      current = null
    }
  }
  if (current) blocks.push(current)

  return blocks
}
