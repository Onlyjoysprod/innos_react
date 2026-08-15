// Currency is per-owner (accounts.User.currency), not platform-fixed — core's
// CurrencyEnum only has RUB registered today, but the owner profile already
// has its own "Валюта" field, so this map is expected to grow. Falls back to
// the raw ISO code for anything not yet mapped, rather than hiding the amount
// or guessing a symbol.
const CURRENCY_SYMBOLS: Record<string, string> = {
  RUB: '₽',
}

export function currencySymbol(currencyCode: string | null | undefined): string {
  if (!currencyCode) return ''
  return CURRENCY_SYMBOLS[currencyCode] ?? currencyCode
}

// Plain number, no currency symbol — for combined displays like "paid/total"
// where the symbol only needs to appear once at the end.
export function formatNumber(amount: string | number | null | undefined): string {
  if (amount == null || amount === '') return '—'
  const value = Number(amount)
  return Number.isFinite(value) ? value.toLocaleString('ru-RU') : String(amount)
}

export function formatMoney(
  amount: string | number | null | undefined,
  currencyCode: string | null | undefined,
): string {
  const formatted = formatNumber(amount)
  if (formatted === '—') return formatted
  const symbol = currencySymbol(currencyCode)
  return symbol ? `${formatted} ${symbol}` : formatted
}
