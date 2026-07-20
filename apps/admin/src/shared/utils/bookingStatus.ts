// Confirmed bookings don't get their own single color — per the backend's own
// guidance, payment fact (amount_due) is what actually matters to an owner at
// a glance, not the status label itself: a confirmed booking with a
// remaining balance (deposit paid, rest due at check-in) needs to look
// different from one that's fully settled, even though both are `confirmed`.
//
// Pass `amountDue: undefined` (as opposed to `null`/a number) when the caller
// genuinely doesn't know the payment state — falls back to a neutral
// "confirmed" color rather than guessing green. Was needed for the
// dashboard's compact chessboard block before 2026-07-21 (occupancy didn't
// carry amount_due yet); now occupancy includes it too, so this path is only
// hit if a future caller has some other reason not to know it.
export function getBookingStatusColorName(status: string | undefined, amountDue: string | number | null | undefined): string {
  switch (status) {
    case 'awaiting_payment':
      return 'orange'
    case 'pending':
      return 'yellow'
    case 'confirmed': {
      if (amountDue === undefined) return 'teal'
      const due = amountDue != null ? Number(amountDue) : 0
      return due > 0 ? 'blue' : 'green'
    }
    case 'completed':
      return 'gray'
    case 'canceled':
      return 'red'
    default:
      return 'gray'
  }
}

// gray-2 reads too close to the default page background to register as a
// tinted cell/block — bumped one shade darker than the rest.
const BACKGROUND_SHADE: Record<string, string> = { gray: '3' }

export function getBookingStatusBackground(colorName: string): string {
  const shade = BACKGROUND_SHADE[colorName] ?? '2'
  return `var(--mantine-color-${colorName}-${shade})`
}
