import type { ReactNode } from 'react'

export function getGmtOffsetLabel(zone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(
      new Date(),
    )
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? ''
  } catch {
    return ''
  }
}

export function getTimezoneOptions(): { value: string; label: string }[] {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  return zones.map((zone) => {
    const offset = getGmtOffsetLabel(zone)
    return { value: zone, label: offset ? `${zone} (${offset})` : zone }
  })
}

// City/region name for search purposes only — IANA zone identifiers stay
// canonical everywhere else (storage, display). Not exhaustive: covers all
// Russian zones plus the world's most commonly relevant cities, so typing a
// Russian city name (e.g. "Москв") finds its zone without scrolling ~400
// options. Zones with no entry here still match by their IANA name/offset.
const RU_TIMEZONE_ALIASES: Record<string, string> = {
  'Europe/Kaliningrad': 'Калининград',
  'Europe/Moscow': 'Москва',
  'Europe/Kirov': 'Киров',
  'Europe/Volgograd': 'Волгоград',
  'Europe/Astrakhan': 'Астрахань',
  'Europe/Saratov': 'Саратов',
  'Europe/Ulyanovsk': 'Ульяновск',
  'Europe/Samara': 'Самара',
  'Europe/Simferopol': 'Симферополь Крым',
  'Asia/Yekaterinburg': 'Екатеринбург',
  'Asia/Omsk': 'Омск',
  'Asia/Novosibirsk': 'Новосибирск',
  'Asia/Barnaul': 'Барнаул',
  'Asia/Tomsk': 'Томск',
  'Asia/Novokuznetsk': 'Новокузнецк',
  'Asia/Krasnoyarsk': 'Красноярск',
  'Asia/Irkutsk': 'Иркутск',
  'Asia/Chita': 'Чита',
  'Asia/Yakutsk': 'Якутск',
  'Asia/Khandyga': 'Хандыга',
  'Asia/Vladivostok': 'Владивосток',
  'Asia/Ust-Nera': 'Усть-Нера',
  'Asia/Magadan': 'Магадан',
  'Asia/Sakhalin': 'Сахалин Южно-Сахалинск',
  'Asia/Srednekolymsk': 'Среднеколымск',
  'Asia/Kamchatka': 'Камчатка Петропавловск-Камчатский',
  'Asia/Anadyr': 'Анадырь',
  'Europe/Kyiv': 'Киев',
  'Europe/Minsk': 'Минск',
  'Asia/Almaty': 'Алматы',
  'Asia/Aqtobe': 'Актобе',
  'Asia/Tashkent': 'Ташкент',
  'Asia/Baku': 'Баку',
  'Asia/Yerevan': 'Ереван',
  'Asia/Tbilisi': 'Тбилиси',
  'Asia/Bishkek': 'Бишкек',
  'Asia/Dushanbe': 'Душанбе',
  'Asia/Ashgabat': 'Ашхабад',
  'Europe/London': 'Лондон',
  'Europe/Paris': 'Париж',
  'Europe/Berlin': 'Берлин',
  'Europe/Madrid': 'Мадрид',
  'Europe/Rome': 'Рим',
  'Europe/Amsterdam': 'Амстердам',
  'Europe/Istanbul': 'Стамбул',
  'Europe/Athens': 'Афины',
  'Europe/Warsaw': 'Варшава',
  'Europe/Prague': 'Прага',
  'Europe/Vienna': 'Вена',
  'Europe/Zurich': 'Цюрих',
  'Europe/Stockholm': 'Стокгольм',
  'Europe/Helsinki': 'Хельсинки',
  'Europe/Lisbon': 'Лиссабон',
  'Europe/Belgrade': 'Белград',
  'Europe/Budapest': 'Будапешт',
  'Europe/Bucharest': 'Бухарест',
  'Europe/Sofia': 'София',
  'Europe/Dublin': 'Дублин',
  'Europe/Brussels': 'Брюссель',
  'Europe/Copenhagen': 'Копенгаген',
  'Europe/Oslo': 'Осло',
  'Asia/Dubai': 'Дубай',
  'Asia/Bangkok': 'Бангкок',
  'Asia/Singapore': 'Сингапур',
  'Asia/Hong_Kong': 'Гонконг',
  'Asia/Tokyo': 'Токио',
  'Asia/Shanghai': 'Шанхай',
  'Asia/Seoul': 'Сеул',
  'Asia/Kolkata': 'Дели Индия',
  'Asia/Jerusalem': 'Иерусалим',
  'Asia/Nicosia': 'Никосия Кипр',
  'America/New_York': 'Нью-Йорк',
  'America/Los_Angeles': 'Лос-Анджелес',
  'America/Chicago': 'Чикаго',
  'America/Denver': 'Денвер',
  'Australia/Sydney': 'Сидней',
  'Africa/Cairo': 'Каир',
}

// Mirrors Mantine's ComboboxItem/ComboboxParsedItemGroup shape structurally
// (not imported — those types live under a non-public deep import path).
// Our timezone data is always a flat list, but the `filter` prop's type
// still has to account for the (unused) grouped-item variant.
interface TimezoneComboboxItem {
  value: string
  label: string
  disabled?: boolean
}
interface TimezoneComboboxItemGroup {
  group: ReactNode
  items: TimezoneComboboxItem[]
}
type TimezoneComboboxParsedItem = TimezoneComboboxItem | TimezoneComboboxItemGroup

export function filterTimezoneOptions({
  options,
  search,
}: {
  options: TimezoneComboboxParsedItem[]
  search: string
  limit: number
}): TimezoneComboboxParsedItem[] {
  const query = search.trim().toLowerCase()
  if (!query) return options
  return options.filter((option) => {
    if ('group' in option) return false
    if (option.label.toLowerCase().includes(query)) return true
    const alias = RU_TIMEZONE_ALIASES[option.value]
    return alias != null && alias.toLowerCase().includes(query)
  })
}
