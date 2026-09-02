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

// Options are the owner's own profile zone plus each hotel's and unit's
// *effective* zone (Hotel/Unit.get_effective() — falls back up the chain,
// ultimately to the profile's, when there's no override of its own),
// deduplicated by zone value so entries sharing a zone with the profile (or
// each other) don't produce redundant options. There's nothing to pick when
// there's only one distinct zone to offer — a selector with a single, forced
// option isn't a real choice — so callers that wrap TimezoneSelect in their
// own layout (e.g. a centering Group) should check this first: TimezoneSelect
// itself renders nothing in that case, but an unconditional wrapper around it
// would still take up space.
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
