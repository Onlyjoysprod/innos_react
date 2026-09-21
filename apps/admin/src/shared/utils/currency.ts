// Валюта задаётся на уровне владельца (accounts.User.currency), а не фиксирована
// платформой — в CurrencyEnum ядра сегодня зарегистрирован только RUB, но в профиле
// владельца уже есть собственное поле "Валюта", так что ожидается рост этой карты.
// Для всего ещё не отображённого используется исходный ISO-код, вместо того чтобы
// скрывать сумму или угадывать символ.
const CURRENCY_SYMBOLS: Record<string, string> = {
  RUB: '₽',
}

export function currencySymbol(currencyCode: string | null | undefined): string {
  if (!currencyCode) return ''
  return CURRENCY_SYMBOLS[currencyCode] ?? currencyCode
}

// Просто число, без символа валюты — для комбинированных отображений вроде
// "оплачено/всего", где символ нужен только один раз в конце.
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
