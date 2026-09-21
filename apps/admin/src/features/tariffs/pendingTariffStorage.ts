// У регистрации нет способа запомнить выбранный платный тариф на backend
// (RegisterSerializer его отбрасывает — регистрация всегда заканчивается
// стандартным trial). Поэтому frontend вместо этого запоминает намерение на
// клиенте: форма регистрации сохраняет его здесь прямо перед отправкой, а
// welcome-prompt после логина потребляет его ровно один раз (только при первом логине).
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

// Одноразовое: сразу очищает оба ключа, чтобы welcome-prompt никогда не мог
// появиться повторно при более позднем, не связанном логине, даже если запрос
// вызывающей стороны не удастся.
export function consumeJustRegistered(): ConsumedRegistrationIntent | null {
  const justRegistered = localStorage.getItem(JUST_REGISTERED_KEY)
  if (!justRegistered) return null

  const rawTariffId = localStorage.getItem(PENDING_TARIFF_ID_KEY)
  localStorage.removeItem(JUST_REGISTERED_KEY)
  localStorage.removeItem(PENDING_TARIFF_ID_KEY)

  const pendingTariffId = rawTariffId ? Number(rawTariffId) : null
  return { pendingTariffId: Number.isFinite(pendingTariffId) ? pendingTariffId : null }
}
