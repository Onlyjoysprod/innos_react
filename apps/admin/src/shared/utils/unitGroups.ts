import type { Hotel, Unit, UnitCategory } from '@innos/api'
import type { ChessboardRow } from '../ui/ChessboardGrid'

interface UnitGroupLabels {
  standalone: string
  noCategory: string
}

// Shared Y-axis grouping for chessboard pages (rate-plan calendar, dashboard
// occupancy overview): every owner unit, grouped under its category (with
// the hotel name appended for disambiguation across hotels), a per-hotel
// "no category" bucket, and a "standalone units" bucket for hotel-less units.
export function buildUnitGroupRows(
  units: Unit[],
  categories: UnitCategory[],
  hotels: Hotel[],
  labels: UnitGroupLabels,
): ChessboardRow[] {
  const hotelNameById = new Map(hotels.map((h) => [h.id, h.name]))
  const categoryById = new Map(categories.map((c) => [c.id, c]))
  const groups = new Map<string, { label: string; units: Unit[] }>()

  for (const unit of units) {
    let groupKey: string
    let groupLabel: string
    if (!unit.hotel) {
      groupKey = 'standalone'
      groupLabel = labels.standalone
    } else if (unit.category) {
      const category = categoryById.get(unit.category)
      groupKey = `category:${unit.category}`
      groupLabel = category ? `${category.name} · ${hotelNameById.get(unit.hotel) ?? ''}` : `#${unit.category}`
    } else {
      groupKey = `hotel:${unit.hotel}`
      groupLabel = `${hotelNameById.get(unit.hotel) ?? ''} · ${labels.noCategory}`
    }
    if (!groups.has(groupKey)) groups.set(groupKey, { label: groupLabel, units: [] })
    groups.get(groupKey)!.units.push(unit)
  }

  const rows: ChessboardRow[] = []
  for (const [groupKey, group] of groups) {
    rows.push({ type: 'group', key: groupKey, label: group.label })
    for (const unit of group.units) {
      rows.push({ type: 'item', key: String(unit.id), label: unit.name })
    }
  }
  return rows
}
