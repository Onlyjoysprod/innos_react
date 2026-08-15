export interface PhoneCountry {
  iso2: string
  dialCode: string
  name: string
  // Max length of the national significant number (digits after the dial
  // code) for this country — used to cap input so e.g. +7 can't take more
  // than its real 10 digits. Approximate ITU/common mobile-number lengths,
  // not a full per-country mask table (see formatNational's own comment in
  // PhoneInput.tsx for why this project doesn't attempt exact masks).
  maxLength: number
}

function flagEmoji(iso2: string): string {
  return String.fromCodePoint(...iso2.toUpperCase().split('').map((c) => 127397 + c.charCodeAt(0)))
}

// Calling codes + Russian display names for the countries most relevant to
// this app's owners/guests (CIS, Europe, and other common source markets).
// Not exhaustive (all ~200 ISO territories) — extend as real usage surfaces
// gaps. Russia listed first so a bare "+7" defaults to it over Kazakhstan.
const COUNTRY_DATA: Array<[iso2: string, dialCode: string, name: string, maxLength: number]> = [
  ['RU', '7', 'Россия', 10],
  ['KZ', '7', 'Казахстан', 10],
  ['BY', '375', 'Беларусь', 9],
  ['UA', '380', 'Украина', 9],
  ['UZ', '998', 'Узбекистан', 9],
  ['KG', '996', 'Киргизия', 9],
  ['TJ', '992', 'Таджикистан', 9],
  ['TM', '993', 'Туркменистан', 8],
  ['AM', '374', 'Армения', 8],
  ['AZ', '994', 'Азербайджан', 9],
  ['GE', '995', 'Грузия', 9],
  ['MD', '373', 'Молдова', 8],
  ['US', '1', 'США', 10],
  ['CA', '1', 'Канада', 10],
  ['GB', '44', 'Великобритания', 10],
  ['DE', '49', 'Германия', 11],
  ['FR', '33', 'Франция', 9],
  ['IT', '39', 'Италия', 10],
  ['ES', '34', 'Испания', 9],
  ['PT', '351', 'Португалия', 9],
  ['NL', '31', 'Нидерланды', 9],
  ['BE', '32', 'Бельгия', 9],
  ['CH', '41', 'Швейцария', 9],
  ['AT', '43', 'Австрия', 11],
  ['PL', '48', 'Польша', 9],
  ['CZ', '420', 'Чехия', 9],
  ['SK', '421', 'Словакия', 9],
  ['SI', '386', 'Словения', 8],
  ['HR', '385', 'Хорватия', 9],
  ['RS', '381', 'Сербия', 9],
  ['BA', '387', 'Босния и Герцеговина', 8],
  ['ME', '382', 'Черногория', 8],
  ['MK', '389', 'Северная Македония', 8],
  ['AL', '355', 'Албания', 9],
  ['RO', '40', 'Румыния', 9],
  ['BG', '359', 'Болгария', 9],
  ['HU', '36', 'Венгрия', 9],
  ['GR', '30', 'Греция', 10],
  ['CY', '357', 'Кипр', 8],
  ['MT', '356', 'Мальта', 8],
  ['IE', '353', 'Ирландия', 9],
  ['IS', '354', 'Исландия', 7],
  ['LU', '352', 'Люксембург', 9],
  ['SE', '46', 'Швеция', 9],
  ['NO', '47', 'Норвегия', 8],
  ['FI', '358', 'Финляндия', 10],
  ['DK', '45', 'Дания', 8],
  ['LT', '370', 'Литва', 8],
  ['LV', '371', 'Латвия', 8],
  ['EE', '372', 'Эстония', 8],
  ['TR', '90', 'Турция', 10],
  ['IL', '972', 'Израиль', 9],
  ['AE', '971', 'ОАЭ', 9],
  ['SA', '966', 'Саудовская Аравия', 9],
  ['QA', '974', 'Катар', 8],
  ['KW', '965', 'Кувейт', 8],
  ['BH', '973', 'Бахрейн', 8],
  ['OM', '968', 'Оман', 8],
  ['JO', '962', 'Иордания', 9],
  ['LB', '961', 'Ливан', 8],
  ['EG', '20', 'Египет', 10],
  ['MA', '212', 'Марокко', 9],
  ['TN', '216', 'Тунис', 8],
  ['DZ', '213', 'Алжир', 9],
  ['ZA', '27', 'ЮАР', 9],
  ['NG', '234', 'Нигерия', 10],
  ['KE', '254', 'Кения', 9],
  ['CN', '86', 'Китай', 11],
  ['JP', '81', 'Япония', 10],
  ['KR', '82', 'Республика Корея', 10],
  ['IN', '91', 'Индия', 10],
  ['PK', '92', 'Пакистан', 10],
  ['BD', '880', 'Бангладеш', 10],
  ['LK', '94', 'Шри-Ланка', 9],
  ['NP', '977', 'Непал', 10],
  ['MN', '976', 'Монголия', 8],
  ['TH', '66', 'Таиланд', 9],
  ['VN', '84', 'Вьетнам', 10],
  ['ID', '62', 'Индонезия', 12],
  ['MY', '60', 'Малайзия', 10],
  ['SG', '65', 'Сингапур', 8],
  ['PH', '63', 'Филиппины', 10],
  ['HK', '852', 'Гонконг', 8],
  ['TW', '886', 'Тайвань', 9],
  ['AU', '61', 'Австралия', 9],
  ['NZ', '64', 'Новая Зеландия', 10],
  ['MX', '52', 'Мексика', 10],
  ['BR', '55', 'Бразилия', 11],
  ['AR', '54', 'Аргентина', 11],
  ['CL', '56', 'Чили', 9],
  ['CO', '57', 'Колумбия', 10],
  ['PE', '51', 'Перу', 9],
  ['UY', '598', 'Уругвай', 8],
  ['EC', '593', 'Эквадор', 9],
  ['VE', '58', 'Венесуэла', 10],
]

export const PHONE_COUNTRIES: PhoneCountry[] = COUNTRY_DATA.map(([iso2, dialCode, name, maxLength]) => ({
  iso2,
  dialCode,
  name,
  maxLength,
}))

export function getFlagEmoji(iso2: string): string {
  return flagEmoji(iso2)
}

export const DEFAULT_PHONE_COUNTRY = PHONE_COUNTRIES[0]
