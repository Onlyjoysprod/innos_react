import { MultiSelect, Stack, Text } from '@mantine/core'
import { useV1HotelsList, useV1UnitCategoriesList, useV1UnitsList } from '@innos/api'
import { useTranslation } from 'react-i18next'

interface WidgetScopeSectionProps {
  hotelIds: number[]
  onHotelIdsChange: (ids: number[]) => void
  unitIds: number[]
  onUnitIdsChange: (ids: number[]) => void
  categoryIds: number[]
  onCategoryIdsChange: (ids: number[]) => void
}

export function WidgetScopeSection({
  hotelIds,
  onHotelIdsChange,
  unitIds,
  onUnitIdsChange,
  categoryIds,
  onCategoryIdsChange,
}: WidgetScopeSectionProps) {
  const { t } = useTranslation()

  const { data: hotelsData } = useV1HotelsList({ page: 1 })
  const { data: unitsData } = useV1UnitsList({ page: 1, page_size: 200 })
  const { data: categoriesData } = useV1UnitCategoriesList({})

  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({ value: String(h.id), label: h.name }))
  const unitOptions = (unitsData?.results ?? []).map((u) => ({ value: String(u.id), label: u.name }))
  const categoryOptions = (categoriesData?.results ?? []).map((c) => ({ value: String(c.id), label: c.name }))

  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        {t('widgets.form.scope.hint')}
      </Text>
      <MultiSelect
        label={t('widgets.form.scope.hotelsLabel')}
        placeholder={t('widgets.form.scope.hotelsPlaceholder')}
        data={hotelOptions}
        value={hotelIds.map(String)}
        onChange={(values) => onHotelIdsChange(values.map(Number))}
        searchable
        clearable
      />
      <MultiSelect
        label={t('widgets.form.scope.unitsLabel')}
        placeholder={t('widgets.form.scope.unitsPlaceholder')}
        data={unitOptions}
        value={unitIds.map(String)}
        onChange={(values) => onUnitIdsChange(values.map(Number))}
        searchable
        clearable
      />
      <MultiSelect
        label={t('widgets.form.scope.categoriesLabel')}
        placeholder={t('widgets.form.scope.categoriesPlaceholder')}
        data={categoryOptions}
        value={categoryIds.map(String)}
        onChange={(values) => onCategoryIdsChange(values.map(Number))}
        searchable
        clearable
      />
    </Stack>
  )
}
