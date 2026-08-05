import { Alert, Avatar, Button, Card, Group, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core'
import { ApiError, useWidgetHotelsList, useWidgetUnitsList, type Widget, type WidgetHotel, type WidgetUnit } from '@innos/api'
import { IconAlertCircle, IconBuildingSkyscraper } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { WidgetThemeConfig } from './theme'
import { WidgetBookingModal } from './WidgetBookingModal'
import { WidgetPhotoCarousel } from './WidgetPhotoCarousel'
import { WidgetThemedButton } from './WidgetThemedButton'

interface WidgetCatalogGridProps {
  widget: Widget
  theme: WidgetThemeConfig
}

interface UnitGroup {
  hotel: WidgetHotel | null
  categoryName: string | null
  units: WidgetUnit[]
}

function groupUnits(units: WidgetUnit[], hotels: WidgetHotel[]): UnitGroup[] {
  const hotelById = new Map(hotels.map((h) => [h.id, h]));
  // Preserve first-seen order for both hotel buckets and category
  // sub-buckets within each hotel — deterministic across renders since the
  // source `units` array order doesn't change between re-fetches with the
  // same params.
  const hotelOrder: (number | null)[] = []
  const byHotel = new Map<number | null, WidgetUnit[]>()
  for (const unit of units) {
    const hotelKey = unit.hotel ?? null
    if (!byHotel.has(hotelKey)) {
      hotelOrder.push(hotelKey)
      byHotel.set(hotelKey, [])
    }
    byHotel.get(hotelKey)!.push(unit)
  }

  const groups: UnitGroup[] = []
  for (const hotelKey of hotelOrder) {
    const hotelUnits = byHotel.get(hotelKey)!
    const categoryOrder: (string | null)[] = []
    const byCategory = new Map<string | null, WidgetUnit[]>()
    for (const unit of hotelUnits) {
      const categoryKey = unit.category_name ?? null
      if (!byCategory.has(categoryKey)) {
        categoryOrder.push(categoryKey)
        byCategory.set(categoryKey, [])
      }
      byCategory.get(categoryKey)!.push(unit)
    }
    for (const categoryKey of categoryOrder) {
      groups.push({
        hotel: hotelKey != null ? (hotelById.get(hotelKey) ?? null) : null,
        categoryName: categoryKey,
        units: byCategory.get(categoryKey)!,
      })
    }
  }
  return groups
}

export function WidgetCatalogGrid({ widget, theme }: WidgetCatalogGridProps) {
  const { t } = useTranslation()
  const widgetKey = widget.widget_key
  const columns = widget.catalog_columns ?? 3
  const rows = widget.catalog_rows ?? 3
  const [bookingUnitId, setBookingUnitId] = useState<number | null>(null)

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
    return <Skeleton height={160} />
  }

  if (units.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {t('widgets.form.embed.previewEmpty')}
      </Text>
    )
  }

  const onViewDates = (unitId: number) => setBookingUnitId(unitId)

  return (
    <>
      {units.length === 1 ? (
        <SimpleGrid cols={{ base: 1, sm: columns }} spacing="sm">
          <WidgetCatalogCard unit={units[0]} hotel={hotels.find((h) => h.id === units[0].hotel)} theme={theme} onViewDates={onViewDates} />
        </SimpleGrid>
      ) : (
        <Stack gap="lg">
          {groupUnits(units, hotels).map((group, index) => (
            <UnitGroupSection
              key={`${group.hotel?.id ?? 'standalone'}-${group.categoryName ?? 'none'}-${index}`}
              group={group}
              columns={columns}
              initialVisible={columns * rows}
              theme={theme}
              onViewDates={onViewDates}
            />
          ))}
        </Stack>
      )}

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

interface UnitGroupSectionProps {
  group: UnitGroup
  columns: number
  initialVisible: number
  theme: WidgetThemeConfig
  onViewDates: (unitId: number) => void
}

function UnitGroupSection({ group, columns, initialVisible, theme, onViewDates }: UnitGroupSectionProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const visibleUnits = expanded ? group.units : group.units.slice(0, initialVisible)
  const hasMore = group.units.length > visibleUnits.length

  return (
    <Stack gap="xs">
      <Group gap={8}>
        {group.hotel ? (
          <>
            <Avatar src={group.hotel.logo_url} radius="sm" size={20} color="blue">
              <IconBuildingSkyscraper size={12} />
            </Avatar>
            <Text fw={600} size="sm">
              {group.hotel.name}
            </Text>
          </>
        ) : (
          <Text fw={600} size="sm">
            {t('widgets.preview.standaloneUnitsLabel')}
          </Text>
        )}
        {group.categoryName !== null && (
          <Text size="sm" c="dimmed">
            · {group.categoryName}
          </Text>
        )}
      </Group>

      <SimpleGrid cols={{ base: 1, sm: columns }} spacing="sm">
        {visibleUnits.map((unit) => (
          <WidgetCatalogCard key={unit.id} unit={unit} hotel={group.hotel ?? undefined} theme={theme} onViewDates={onViewDates} />
        ))}
      </SimpleGrid>

      {hasMore && (
        <Button variant="subtle" size="xs" onClick={() => setExpanded(true)} style={{ alignSelf: 'flex-start' }}>
          {t('widgets.preview.showMoreButton')}
        </Button>
      )}
    </Stack>
  )
}

interface WidgetCatalogCardProps {
  unit: WidgetUnit
  hotel?: WidgetHotel
  theme: WidgetThemeConfig
  onViewDates: (unitId: number) => void
}

function WidgetCatalogCard({ unit, hotel, theme, onViewDates }: WidgetCatalogCardProps) {
  const { t } = useTranslation()

  return (
    <Card withBorder padding="sm" style={{ borderColor: theme.container.border_color, borderRadius: theme.container.border_radius }}>
      <WidgetPhotoCarousel images={unit.images} alt={unit.name} radius={Math.max(theme.container.border_radius - 4, 0)} />
      <Text fw={600} size="sm" mt="xs" style={{ color: theme.text.color }}>
        {unit.name}
      </Text>
      {hotel && (
        <Text size="xs" c="dimmed">
          {hotel.name}
        </Text>
      )}
      <WidgetThemedButton theme={theme.button} size="xs" mt="sm" fullWidth onClick={() => onViewDates(unit.id)}>
        {t('widgets.preview.viewDatesButton')}
      </WidgetThemedButton>
    </Card>
  )
}
