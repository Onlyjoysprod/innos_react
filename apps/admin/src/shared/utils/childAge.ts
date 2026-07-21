// Mirrors bookings.utils.get_effective_child_settings on the backend: nearest
// explicitly-configured level along Unit -> UnitCategory -> Hotel -> Owner (a
// level counts as configured once its child_price_age_from is set). Kept in
// sync with the backend chain rather than calling it, since every level's
// fields are already plain, fully-typed serializer fields the admin app
// fetches anyway (unlike the widget's separate, untyped WidgetUnitChildPricing
// endpoint, which isn't reachable from this app).
//
// When nothing is configured anywhere, this deliberately does NOT try to
// mirror the backend's own fallback constant (core.constants.
// DEFAULT_MAX_CHILD_AGE) — duplicating that number here would silently drift
// if it ever changes there. FALLBACK_CEILING below is just a generous,
// UI-only upper bound for the age dropdown; the backend's own validation
// (BookingGuest.clean()/BookingSerializer.validate(), 0..get_max_child_age())
// is the real source of truth and will surface the actual limit in its error
// message if a picked age turns out to be too old.
const FALLBACK_CEILING = 17

export interface ChildAgeLevel {
  child_price_age_from?: number | null
  child_price_age_to?: number | null
}

export interface ChildAgeUnit extends ChildAgeLevel {
  category?: number | null
  hotel?: number | null
}

export function getMaxChildAge(
  unit: ChildAgeUnit | undefined,
  categories: Array<{ id: number } & ChildAgeLevel>,
  hotels: Array<{ id: number } & ChildAgeLevel>,
  owner: ChildAgeLevel | undefined,
): number {
  const levels = [unit]
  if (unit?.category != null) levels.push(categories.find((c) => c.id === unit.category))
  if (unit?.hotel != null) levels.push(hotels.find((h) => h.id === unit.hotel))
  levels.push(owner)
  for (const level of levels) {
    if (level?.child_price_age_from != null) return level.child_price_age_to ?? FALLBACK_CEILING
  }
  return FALLBACK_CEILING
}
