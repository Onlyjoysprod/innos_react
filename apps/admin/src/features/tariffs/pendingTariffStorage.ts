// Registration has no way to remember a chosen paid tariff on the backend
// (RegisterSerializer discards it — registration always ends up on the
// default trial). So the frontend remembers intent client-side instead:
// the registration form stores it here right before submitting, and the
// post-login welcome prompt consumes it exactly once (first login only).
const JUST_REGISTERED_KEY = 'innos:justRegistered'
const PENDING_TARIFF_ID_KEY = 'innos:pendingTariffId'

export function markJustRegistered(tariffId: number | null): void {
  localStorage.setItem(JUST_REGISTERED_KEY, '1')
  if (tariffId != null) {
    localStorage.setItem(PENDING_TARIFF_ID_KEY, String(tariffId))
  } else {
    localStorage.removeItem(PENDING_TARIFF_ID_KEY)
  }
}

export interface ConsumedRegistrationIntent {
  pendingTariffId: number | null
}

// Single-use: clears both keys immediately so the welcome prompt can never
// reappear on a later, unrelated login even if the caller's fetch fails.
export function consumeJustRegistered(): ConsumedRegistrationIntent | null {
  const justRegistered = localStorage.getItem(JUST_REGISTERED_KEY)
  if (!justRegistered) return null

  const rawTariffId = localStorage.getItem(PENDING_TARIFF_ID_KEY)
  localStorage.removeItem(JUST_REGISTERED_KEY)
  localStorage.removeItem(PENDING_TARIFF_ID_KEY)

  const pendingTariffId = rawTariffId ? Number(rawTariffId) : null
  return { pendingTariffId: Number.isFinite(pendingTariffId) ? pendingTariffId : null }
}
