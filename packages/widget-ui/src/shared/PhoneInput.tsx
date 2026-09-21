import { Combobox, Group, Input, InputBase, TextInput, useCombobox } from '@mantine/core'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWidgetPortalTarget } from '../PortalTargetContext'
import { DEFAULT_PHONE_COUNTRY, getFlagEmoji, PHONE_COUNTRIES, type PhoneCountry } from './phoneCountries'

interface PhoneInputProps {
  label?: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  error?: string
}

// Сначала самый длинный код страны, чтобы, например, "+995..." (Грузия) не поглощался
// более коротким несвязанным префиксом — коды стран занимают от 1 до 3 цифр.
const COUNTRIES_BY_DIAL_CODE_LENGTH = [...PHONE_COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length)

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '')
}

// Универсальная группировка 3-3-2-2... — это не настоящий формат для каждой страны, но
// собственный валидатор телефонов бэкенда (core/validators.py:validate_phone) тоже
// его не требует: он проверяет только допустимые символы и количество цифр от 7 до 15,
// независимо от страны. Это делает номера читаемыми без необходимости
// в настоящей таблице масок для каждого телефонного кода.
function formatNational(digits: string): string {
  const groups: string[] = []
  let rest = digits
  if (rest) {
    groups.push(rest.slice(0, 3))
    rest = rest.slice(3)
  }
  while (rest) {
    const size = groups.length === 1 ? 3 : 2
    groups.push(rest.slice(0, size))
    rest = rest.slice(size)
  }
  return groups.join(' ')
}

function parseValue(value: string): { country: PhoneCountry; nationalDigits: string } {
  const digits = onlyDigits(value)
  for (const country of COUNTRIES_BY_DIAL_CODE_LENGTH) {
    if (digits.startsWith(country.dialCode)) {
      return { country, nationalDigits: digits.slice(country.dialCode.length) }
    }
  }
  return { country: DEFAULT_PHONE_COUNTRY, nationalDigits: digits }
}

export function PhoneInput({ label, value, onChange, required, error }: PhoneInputProps) {
  const { t } = useTranslation()
  const combobox = useCombobox()
  const portalTarget = useWidgetPortalTarget()
  const [countrySearch, setCountrySearch] = useState('')

  const [country, setCountry] = useState(() => parseValue(value).country)
  const [nationalDigits, setNationalDigits] = useState(() => parseValue(value).nationalDigits)
  const [lastEmitted, setLastEmitted] = useState(value)

  // Повторная синхронизация от родителя, только если он меняет значение помимо нас
  // (например, сброс формы при повторном открытии модалки) — не при каждом рендере, иначе наше
  // собственное переформатированное эхо нажатий пользователя боролось бы с курсором.
  if (value !== lastEmitted) {
    const parsed = parseValue(value)
    setLastEmitted(value)
    if (parsed.country.iso2 !== country.iso2 || parsed.nationalDigits !== nationalDigits) {
      setCountry(parsed.country)
      setNationalDigits(parsed.nationalDigits)
    }
  }

  const emit = (nextCountry: PhoneCountry, nextDigits: string) => {
    const combined = nextDigits ? `+${nextCountry.dialCode} ${formatNational(nextDigits)}` : ''
    setLastEmitted(combined)
    onChange(combined)
  }

  const maxNationalDigits = country.maxLength

  const filteredCountries = countrySearch.trim()
    ? PHONE_COUNTRIES.filter(
        (c) =>
          c.name.toLowerCase().includes(countrySearch.trim().toLowerCase()) || c.dialCode.includes(countrySearch.trim()),
      )
    : PHONE_COUNTRIES

  return (
    <Input.Wrapper label={label} required={required} error={error}>
      <Group gap={0} wrap="nowrap">
        <Combobox
          store={combobox}
          width={260}
          position="bottom-start"
          portalProps={{ target: portalTarget }}
          onOptionSubmit={(iso2) => {
            const next = PHONE_COUNTRIES.find((c) => c.iso2 === iso2) ?? country
            const trimmed = nationalDigits.slice(0, next.maxLength)
            setCountry(next)
            setNationalDigits(trimmed)
            emit(next, trimmed)
            combobox.closeDropdown()
            setCountrySearch('')
          }}
        >
          <Combobox.Target>
            <InputBase
              component="button"
              type="button"
              pointer
              w={90}
              rightSection={<Combobox.Chevron />}
              rightSectionPointerEvents="none"
              onClick={() => combobox.toggleDropdown()}
              styles={{ input: { borderTopRightRadius: 0, borderBottomRightRadius: 0, borderRight: 'none' } }}
            >
              {getFlagEmoji(country.iso2)} +{country.dialCode}
            </InputBase>
          </Combobox.Target>
          <Combobox.Dropdown>
            <Combobox.Search
              value={countrySearch}
              onChange={(event) => setCountrySearch(event.currentTarget.value)}
              placeholder={t('common.search')}
            />
            <Combobox.Options mah={220} style={{ overflowY: 'auto' }}>
              {filteredCountries.length === 0 ? (
                <Combobox.Empty>{t('common.noResults')}</Combobox.Empty>
              ) : (
                filteredCountries.map((c) => (
                  <Combobox.Option value={c.iso2} key={c.iso2}>
                    {getFlagEmoji(c.iso2)} +{c.dialCode} {c.name}
                  </Combobox.Option>
                ))
              )}
            </Combobox.Options>
          </Combobox.Dropdown>
        </Combobox>

        <TextInput
          value={formatNational(nationalDigits)}
          onChange={(event) => {
            const digits = onlyDigits(event.currentTarget.value).slice(0, maxNationalDigits)
            setNationalDigits(digits)
            emit(country, digits)
          }}
          style={{ flex: 1 }}
          styles={{ input: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 } }}
        />
      </Group>
    </Input.Wrapper>
  )
}
