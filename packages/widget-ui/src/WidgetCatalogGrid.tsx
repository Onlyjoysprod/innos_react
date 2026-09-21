import { Alert, Avatar, Badge, Box, Card, Group, Select, Skeleton, Stack, Text } from '@mantine/core'
import { ApiError, useWidgetHotelsList, useWidgetUnitsList, type WidgetHotel, type WidgetUnit } from '@innos/api'
import { IconAlertCircle, IconBuildingSkyscraper, IconCircleCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useWidgetPortalTarget } from './PortalTargetContext'
import { formatMoney } from './shared/currency'
import type { WidgetThemeConfig } from './theme'
import type { WidgetPreviewSource } from './types'
import { WidgetBookingModal } from './WidgetBookingModal'
import { WidgetCardSlider } from './WidgetCardSlider'
import { WidgetImageLightbox } from './WidgetImageLightbox'
import { WidgetPhotoCarousel } from './WidgetPhotoCarousel'
import { WidgetThemedButton } from './WidgetThemedButton'

interface WidgetCatalogGridProps {
  widget: WidgetPreviewSource
  theme: WidgetThemeConfig
}

type FilterValue = 'all' | 'other' | 'standalone' | `category:${number}`

interface FilterOption {
  value: FilterValue
  label: string
}

// Ось фильтра сводит отель+категорию в одно измерение согласно явной
// продуктовой спецификации: "Все" / по одной опции на отдельную категорию / "Остальные
// номера" (привязаны к отелю, без категории) / "Отдельные помещения"
// (автономные, без отеля). Скрывается полностью, когда фильтровать нечего —
// например, виджет ограничен ровно одной категорией или областью только из автономных юнитов —
// а не только отдельные опции внутри него.
function buildFilterOptions(units: readonly WidgetUnit[], t: TFunction): FilterOption[] {
  const categories = new Map<number, string>()
  let hasOther = false
  let hasStandalone = false
  for (const unit of units) {
    if (unit.hotel == null) {
      hasStandalone = true
    } else if (unit.category != null) {
      if (!categories.has(unit.category)) categories.set(unit.category, unit.category_name ?? '')
    } else {
      hasOther = true
    }
  }

  const bucketCount = categories.size + (hasOther ? 1 : 0) + (hasStandalone ? 1 : 0)
  if (bucketCount <= 1) return []

  const options: FilterOption[] = [{ value: 'all', label: t('widgets.preview.filterAll') }]
  for (const [categoryId, categoryName] of categories) {
    options.push({ value: `category:${categoryId}`, label: categoryName })
  }
  if (hasOther) options.push({ value: 'other', label: t('widgets.preview.filterOtherUnits') })
  if (hasStandalone) options.push({ value: 'standalone', label: t('widgets.preview.standaloneUnitsLabel') })
  return options
}

function matchesFilter(unit: WidgetUnit, filter: FilterValue): boolean {
  if (filter === 'all') return true
  if (filter === 'standalone') return unit.hotel == null
  if (filter === 'other') return unit.hotel != null && unit.category == null
  return unit.category === Number(filter.slice('category:'.length))
}

export function WidgetCatalogGrid({ widget, theme }: WidgetCatalogGridProps) {
  const { t } = useTranslation()
  const portalTarget = useWidgetPortalTarget()
  const widgetKey = widget.widget_key
  const desktopCardsPerView = widget.catalog_cards_per_slide ?? 3
  const [bookingUnitId, setBookingUnitId] = useState<number | null>(null)
  const [filter, setFilter] = useState<FilterValue>('all')

  const hotelsQuery = useWidgetHotelsList(widgetKey)
  const unitsQuery = useWidgetUnitsList(widgetKey, undefined)

  const blockedByDomains = [hotelsQuery.error, unitsQuery.error].some(
    (error) => error instanceof ApiError && error.status === 403,
  )

  if (blockedByDomains) {
    return (
      <Alert color="orange" icon={<IconAlertCircle size={16} />}>
        {t('widgets.form.embed.previewBlockedByDomains')}
      </Alert>
    )
  }

  const isLoading = hotelsQuery.isLoading || unitsQuery.isLoading
  const units = unitsQuery.data ?? []
  const hotels = hotelsQuery.data ?? []

  if (isLoading) {
    return <Skeleton height={260} />
  }

  if (units.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {t('widgets.form.embed.previewEmpty')}
      </Text>
    )
  }

  const hotelById = new Map(hotels.map((h) => [h.id, h]))
  const filterOptions = buildFilterOptions(units, t)
  const visibleUnits = filterOptions.length > 0 ? units.filter((unit) => matchesFilter(unit, filter)) : units

  return (
    <>
      <Stack gap="md">
        {filterOptions.length > 0 && (
          <Select
            data={filterOptions}
            value={filter}
            onChange={(value) => setFilter((value as FilterValue) ?? 'all')}
            allowDeselect={false}
            comboboxProps={{ portalProps: { target: portalTarget } }}
            w={{ base: '100%', sm: 260 }}
            styles={{ input: { borderRadius: theme.container.border_radius } }}
          />
        )}

        {visibleUnits.length > 0 ? (
          <WidgetCardSlider
            items={visibleUnits}
            getKey={(unit) => unit.id}
            desktopCardsPerView={desktopCardsPerView}
            renderCard={(unit) => (
              <WidgetCatalogCard
                unit={unit}
                hotel={unit.hotel != null ? hotelById.get(unit.hotel) : undefined}
                theme={theme}
                onViewDates={setBookingUnitId}
              />
            )}
          />
        ) : (
          <Text size="sm" c="dimmed">
            {t('widgets.form.embed.previewEmpty')}
          </Text>
        )}
      </Stack>

      <WidgetBookingModal
        key={bookingUnitId ?? 'closed'}
        widgetKey={widgetKey}
        opened={bookingUnitId !== null}
        onClose={() => setBookingUnitId(null)}
        unitId={bookingUnitId ?? undefined}
      />
    </>
  )
}

interface WidgetCatalogCardProps {
  unit: WidgetUnit
  hotel?: WidgetHotel
  theme: WidgetThemeConfig
  onViewDates: (unitId: number) => void
}

// Здесь нет бейджа тарифного плана/цены — на этом этапе даты ещё не выбраны, поэтому
// оценивать нечего. Включённые/опциональные услуги вместо этого отражают собственные
// бесплатные и платные услуги юнита/категории (см. widget/serializers.py —
// get_services без start_date/end_date разрешается в rate_plan=None, что означает
// именно "бесплатные услуги юнита/категории" против "платных услуг юнита/категории",
// без участия тарифа).
function WidgetCatalogCard({ unit, hotel, theme, onViewDates }: WidgetCatalogCardProps) {
  const { t } = useTranslation()
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const included = unit.services.included
  const optional = unit.services.optional

  return (
    <>
      <Card
        withBorder
        padding="sm"
        h="100%"
        style={{
          borderColor: theme.container.border_color,
          borderRadius: theme.container.border_radius,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Box style={{ flex: 1 }}>
          <WidgetPhotoCarousel
            images={unit.images}
            alt={unit.name}
            height={180}
            radius={Math.max(theme.container.border_radius - 4, 0)}
            onExpand={setLightboxIndex}
          />
          <Text fw={600} size="sm" mt="xs" style={{ color: theme.container.text_color }}>
            {unit.name}
          </Text>
          {hotel && (
            <Group gap={6} mt={2} wrap="nowrap">
              <Avatar src={hotel.logo_url} radius="sm" size={16} color="blue">
                <IconBuildingSkyscraper size={10} />
              </Avatar>
              <Text size="xs" truncate style={{ color: theme.container.text_color, opacity: 0.7 }}>
                {hotel.name}
              </Text>
            </Group>
          )}
          {unit.effective_description && (
            <Text size="xs" mt={4} lineClamp={2} style={{ color: theme.container.text_color, opacity: 0.7 }}>
              {unit.effective_description}
            </Text>
          )}

          {included.length > 0 && (
            <Group gap={4} wrap="wrap" mt={8}>
              {included.map((service) => (
                <Badge
                  key={service.id}
                  variant="light"
                  color="teal"
                  radius="xl"
                  size="sm"
                  leftSection={<IconCircleCheck size={11} />}
                  style={{ textTransform: 'none', fontWeight: 500 }}
                >
                  {service.name}
                </Badge>
              ))}
            </Group>
          )}

          {optional.length > 0 && (
            <Stack gap={2} mt={8}>
              {optional.map((service) => (
                <Group key={service.id} gap={6} justify="space-between" wrap="nowrap">
                  <Text size="xs" c="dimmed" truncate>
                    {service.name}
                  </Text>
                  <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                    {t('widgets.booking.perNight', { amount: formatMoney(service.price ?? 0, unit.currency) })}
                  </Text>
                </Group>
              ))}
            </Stack>
          )}
        </Box>

        <WidgetThemedButton theme={theme.button} size="xs" mt="sm" fullWidth onClick={() => onViewDates(unit.id)}>
          {t('widgets.preview.viewDatesButton')}
        </WidgetThemedButton>
      </Card>
      <WidgetImageLightbox
        images={unit.images}
        alt={unit.name}
        initialIndex={lightboxIndex ?? 0}
        opened={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
      />
    </>
  )
}
