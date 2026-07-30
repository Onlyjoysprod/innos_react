import { MultiSelect, Stack, Text } from '@mantine/core'
import { useV1HotelsList, useV1UnitsList } from '@innos/api'
import { useTranslation } from 'react-i18next'

interface StaffAccessSectionProps {
  hotelIds: number[]
  onHotelIdsChange: (ids: number[]) => void
  unitIds: number[]
  onUnitIdsChange: (ids: number[]) => void
}

export function StaffAccessSection({ hotelIds, onHotelIdsChange, unitIds, onUnitIdsChange }: StaffAccessSectionProps) {
  const { t } = useTranslation()

  const { data: hotelsData } = useV1HotelsList({ page: 1 })
  const { data: unitsData } = useV1UnitsList({ page: 1, page_size: 200 })

  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({ value: String(h.id), label: h.name }))
  // Доступ к отелю автоматически даёт доступ ко всем его юнитам (см. User.get_accessible_units
  // на бэкенде) — юниты уже выбранных отелей тут показывать бессмысленно, точечный выбор
  // работает только для самостоятельных юнитов и юнитов из невыбранных отелей.
  const coveredByHotel = new Set(
    (unitsData?.results ?? [])
      .filter((u) => u.hotel != null && hotelIds.includes(u.hotel))
      .map((u) => u.id),
  )
  const unitOptions = (unitsData?.results ?? [])
    .filter((u) => !coveredByHotel.has(u.id))
    .map((u) => ({ value: String(u.id), label: u.name }))
  const visibleUnitIds = unitIds.filter((id) => !coveredByHotel.has(id))

  return (
    <Stack gap="sm">
      <MultiSelect
        label={t('staff.form.accessibleHotelsLabel')}
        placeholder={t('staff.form.accessibleHotelsPlaceholder')}
        data={hotelOptions}
        value={hotelIds.map(String)}
        onChange={(values) => onHotelIdsChange(values.map(Number))}
        searchable
        clearable
      />
      <MultiSelect
        label={t('staff.form.accessibleUnitsLabel')}
        placeholder={t('staff.form.accessibleUnitsPlaceholder')}
        data={unitOptions}
        value={visibleUnitIds.map(String)}
        onChange={(values) => onUnitIdsChange(values.map(Number))}
        searchable
        clearable
      />
      <Text size="xs" c="dimmed">
        {t('staff.form.accessibleUnitsHint')}
      </Text>
    </Stack>
  )
}
