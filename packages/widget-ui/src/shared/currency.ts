// Валюта задаётся на владельца (accounts.User.currency), а не зафиксирована платформой —
// в CurrencyEnum core сегодня зарегистрирован только RUB, но в профиле владельца уже
// есть собственное поле "Валюта", поэтому ожидается, что эта карта будет расти. Для всего,
// что ещё не размечено, откатывается на сырой код ISO, а не скрывает сумму
// или угадывает символ.
const CURRENCY_SYMBOLS: Record<string, string> = {
  RUB: '₽',
}

export function currencySymbol(currencyCode: string | null | undefined): string {
  if (!currencyCode) return ''
  return CURRENCY_SYMBOLS[currencyCode] ?? currencyCode
}

// Простое число без символа валюты — для комбинированных отображений вроде "оплачено/итого",
// где символ должен появляться только один раз в конце.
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
