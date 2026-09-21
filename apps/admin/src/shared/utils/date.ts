// Нативные методы Date, а не `toISOString()` — та форматирует в UTC и может
// сдвинуть календарный день для локальных часовых поясов с отрицательным смещением.
export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getMonthDays(year: number, month: number): Date[] {
  const days: Date[] = []
  const cursor = new Date(year, month, 1)
  while (cursor.getMonth() === month) {
    days.push(new Date(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month + delta, 1)
  return { year: date.getFullYear(), month: date.getMonth() }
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

const RU_WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const RU_MONTHS = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
]

export function formatDayOfMonth(date: Date): string {
  return String(date.getDate())
}

export function formatWeekdayShort(date: Date): string {
  return RU_WEEKDAYS_SHORT[date.getDay()]
}

export function formatMonthYear(year: number, month: number): string {
  return `${RU_MONTHS[month]} ${year}`
}

export function formatMonthName(month: number): string {
  return RU_MONTHS[month]
}

export const MONTH_COUNT = RU_MONTHS.length

export function formatDateRu(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}.${month}.${year}`
}

// Для полных ISO-datetime (например, cancellation_requested_at) — локальное время,
// а не разбор только даты, как в formatDateRu, поскольку тут есть реальное время
// суток для отображения.
export function formatDateTimeRu(isoDatetime: string): string {
  const date = new Date(isoDatetime)
  const datePart = formatDateRu(toIsoDate(date))
  const timePart = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return `${datePart} ${timePart}`
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay()
  return day === 0 || day === 6
}

// Настенное время/дата, как они воспринимаются в произвольной IANA-зоне — у нативного
// Date самого по себе нет понятия "сейчас в зоне X" (он всегда либо в локальной
// системной зоне, либо в UTC), поэтому это считывается обратно из собственных
// tzdata Intl через formatToParts, вместо подключения библиотеки дат только ради
// этого одного преобразования.
export function getNowInTimezone(timeZone: string): {
  year: number
  month: number
  day: number
  hours: number
  minutes: number
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { year: get('year'), month: get('month') - 1, day: get('day'), hours: get('hour'), minutes: get('minute') }
}

// Горизонтальное смещение в пикселях линии "сейчас" внутри прокручиваемого
// содержимого сетки шахматки — undefined, если сегодняшний день (в `timeZone`)
// не входит в число видимых колонок. Позиция внутри сегодняшней колонки
// пропорциональна времени суток (00:00 → левый край, 24:00 → правый край).
export function getNowLineOffsetPx(
  dayKeys: string[],
  cellWidth: number,
  labelWidth: number,
  timeZone: string,
): number | undefined {
  const { year, month, day, hours, minutes } = getNowInTimezone(timeZone)
  const index = dayKeys.indexOf(toIsoDate(new Date(year, month, day)))
  if (index === -1) return undefined
  const fractionOfDay = (hours * 60 + minutes) / (24 * 60)
  return labelWidth + index * cellWidth + fractionOfDay * cellWidth
}
