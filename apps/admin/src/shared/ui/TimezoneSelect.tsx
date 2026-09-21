import { Select } from '@mantine/core'
import type { Hotel, Unit } from '@innos/api'
import { IconWorld } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { getGmtOffsetLabel } from '../utils/timezone'

interface TimezoneSelectProps {
  value: string
  onChange: (value: string) => void
  profileTimezone?: string | null
  hotels: Hotel[]
  units: Unit[]
}

// Опции — это собственная зона профиля владельца плюс *эффективная* зона каждого
// отеля и юнита (Hotel/Unit.get_effective() — откатывается вверх по цепочке,
// в конце концов к зоне профиля, когда своего переопределения нет),
// дедуплицированные по значению зоны, чтобы записи, разделяющие зону с профилем
// (или друг с другом), не создавали избыточные опции. Выбирать не из чего, когда
// есть только одна уникальная зона для предложения — селектор с единственной,
// принудительной опцией не является настоящим выбором — поэтому вызывающему коду,
// оборачивающему TimezoneSelect в свою собственную раскладку (например, центрирующую
// Group), следует сначала проверить это: сам TimezoneSelect в этом случае ничего
// не рендерит, но безусловная обёртка вокруг него всё равно займёт место.
export function useTimezoneOptions(
  profileTimezone: string | null | undefined,
  hotels: Hotel[],
  units: Unit[],
): { value: string; label: string }[] {
  const { t } = useTranslation()

  const options: { value: string; label: string }[] = []
  const seen = new Set<string>()

  if (profileTimezone) {
    options.push({
      value: profileTimezone,
      label: `${t('common.timezoneProfileOption')} — ${profileTimezone} (${getGmtOffsetLabel(profileTimezone)})`,
    })
    seen.add(profileTimezone)
  }
  for (const hotel of hotels) {
    const tz = hotel.effective?.timezone
    if (!tz || seen.has(tz)) continue
    seen.add(tz)
    options.push({ value: tz, label: `${hotel.name} — ${tz} (${getGmtOffsetLabel(tz)})` })
  }
  for (const unit of units) {
    const tz = unit.effective?.timezone
    if (!tz || seen.has(tz)) continue
    seen.add(tz)
    options.push({ value: tz, label: `${unit.name} — ${tz} (${getGmtOffsetLabel(tz)})` })
  }

  return options
}

export function TimezoneSelect({ value, onChange, profileTimezone, hotels, units }: TimezoneSelectProps) {
  const { t } = useTranslation()
  const options = useTimezoneOptions(profileTimezone, hotels, units)

  if (options.length <= 1) return null

  return (
    <Select
      data={options}
      value={value}
      onChange={(newValue) => newValue && onChange(newValue)}
      allowDeselect={false}
      w={300}
      size="sm"
      leftSection={<IconWorld size={14} />}
      aria-label={t('common.timezoneLabel')}
    />
  )
}
