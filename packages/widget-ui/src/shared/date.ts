// Урезанный порт apps/admin/src/shared/utils/date.ts — только функции,
// реально используемые в UI виджета (toIsoDate/addDays/daysBetween/formatDateRu).
// Нативные методы Date, а не `toISOString()` — она форматирует в UTC и может
// сдвинуть календарный день для локальных таймзон с отрицательным смещением.
export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(iso: string, delta: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year, month - 1, day + delta)
  return toIsoDate(date)
}

export function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number)
  const [ty, tm, td] = toIso.split('-').map(Number)
  const from = Date.UTC(fy, fm - 1, fd)
  const to = Date.UTC(ty, tm - 1, td)
  return Math.round((to - from) / (24 * 60 * 60 * 1000))
}

export function formatDateRu(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}.${month}.${year}`
}
