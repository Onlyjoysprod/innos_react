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

// Название города/региона используется только для поиска — идентификаторы IANA-зон
// остаются каноничными везде (хранение, отображение). Список не исчерпывающий: покрывает все
// российские зоны плюс самые часто используемые города мира, чтобы ввод
// русского названия города (например, "Москв") находил нужную зону без прокрутки ~400
// вариантов. Зоны без записи здесь всё равно находятся по названию IANA/смещению.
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

// Структурно повторяет форму ComboboxItem/ComboboxParsedItemGroup из Mantine
// (не импортируется — эти типы лежат по непубличному глубокому пути импорта).
// Наши данные по таймзонам всегда представлены плоским списком, но тип пропа `filter`
// всё равно должен учитывать (неиспользуемый) вариант сгруппированного элемента.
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
