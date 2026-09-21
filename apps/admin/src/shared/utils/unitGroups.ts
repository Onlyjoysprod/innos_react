import type { Hotel, Unit, UnitCategory } from '@innos/api'
import type { ChessboardRow } from '../ui/ChessboardGrid'

interface UnitGroupLabels {
  standalone: string
  noCategory: string
}

// Общая группировка по оси Y для страниц шахматки (календарь тарифных планов,
// обзор загрузки на дашборде): каждый юнит владельца группируется по своей категории
// (с префиксом названия отеля для устранения неоднозначности между отелями),
// корзина "без категории" на каждый отель и корзина "автономные юниты" для юнитов без отеля.
// Порядок строк: отели в порядке массива `hotels`, собственные категории каждого отеля (в
// порядке массива `categories`), затем корзина "без категории" этого отеля,
// а когда все отели пройдены — корзина автономных юнитов в самом конце.
export function buildUnitGroupRows(
  units: Unit[],
  categories: UnitCategory[],
  hotels: Hotel[],
  labels: UnitGroupLabels,
): ChessboardRow[] {
  const categoryById = new Map(categories.map((c) => [c.id, c]))
  // hotelId -> (categoryId -> units), хранит id категорий-сирот (на которые
  // ссылается юнит, но которых нет в `categories`) вместе с известными,
  // чтобы ничего не терялось незаметно.
  const categoryUnitsByHotel = new Map<number, Map<number, Unit[]>>()
  const noCategoryUnitsByHotel = new Map<number, Unit[]>()
  const standaloneUnits: Unit[] = []

  for (const unit of units) {
    if (!unit.hotel) {
      standaloneUnits.push(unit)
    } else if (unit.category) {
      if (!categoryUnitsByHotel.has(unit.hotel)) categoryUnitsByHotel.set(unit.hotel, new Map())
      const hotelCategories = categoryUnitsByHotel.get(unit.hotel)!
      if (!hotelCategories.has(unit.category)) hotelCategories.set(unit.category, [])
      hotelCategories.get(unit.category)!.push(unit)
    } else {
      if (!noCategoryUnitsByHotel.has(unit.hotel)) noCategoryUnitsByHotel.set(unit.hotel, [])
      noCategoryUnitsByHotel.get(unit.hotel)!.push(unit)
    }
  }

  // Отели, на которые ссылается юнит, но которых нет в `hotels` (удалённые/устаревшие),
  // всё равно получают свою корзину — она добавляется после известных отелей.
  const knownHotelIds = new Set(hotels.map((h) => h.id))
  const extraHotelIds = [...new Set([...categoryUnitsByHotel.keys(), ...noCategoryUnitsByHotel.keys()])].filter(
    (id) => !knownHotelIds.has(id),
  )
  const orderedHotels = [...hotels, ...extraHotelIds.map((id) => ({ id, name: `#${id}` }) as Hotel)]

  const rows: ChessboardRow[] = []
  for (const hotel of orderedHotels) {
    const hotelCategories = categoryUnitsByHotel.get(hotel.id)
    if (hotelCategories) {
      const knownCategoryIds = categories.filter((c) => hotelCategories.has(c.id)).map((c) => c.id)
      const orphanCategoryIds = [...hotelCategories.keys()].filter((id) => !categoryById.has(id))
      for (const categoryId of [...knownCategoryIds, ...orphanCategoryIds]) {
        const category = categoryById.get(categoryId)
        const label = category ? `${hotel.name} · ${category.name}` : `#${categoryId}`
        rows.push({ type: 'group', key: `category:${categoryId}`, label })
        for (const unit of hotelCategories.get(categoryId)!) {
          rows.push({ type: 'item', key: String(unit.id), label: unit.name })
        }
      }
    }
    const noCategoryUnits = noCategoryUnitsByHotel.get(hotel.id)
    if (noCategoryUnits) {
      rows.push({ type: 'group', key: `hotel:${hotel.id}`, label: `${hotel.name} · ${labels.noCategory}` })
      for (const unit of noCategoryUnits) {
        rows.push({ type: 'item', key: String(unit.id), label: unit.name })
      }
    }
  }

  if (standaloneUnits.length > 0) {
    rows.push({ type: 'group', key: 'standalone', label: labels.standalone })
    for (const unit of standaloneUnits) {
      rows.push({ type: 'item', key: String(unit.id), label: unit.name })
    }
  }

  return rows
}
