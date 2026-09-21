// Отражает bookings.utils.get_effective_child_settings на бэкенде: ближайший
// явно настроенный уровень по цепочке Unit -> UnitCategory -> Hotel -> Owner
// (уровень считается настроенным, как только установлен его child_price_age_from).
// Поддерживается в синхронизации с цепочкой бэкенда, а не вызовом её напрямую,
// так как поля каждого уровня и так уже обычные, полностью типизированные поля
// сериализатора, которые admin-приложение и так загружает (в отличие от отдельного,
// нетипизированного endpoint'а WidgetUnitChildPricing у виджета, который недоступен
// из этого приложения).
//
// Когда нигде ничего не настроено, это намеренно НЕ пытается отразить собственную
// резервную константу бэкенда (core.constants.DEFAULT_MAX_CHILD_AGE) — дублирование
// этого числа здесь незаметно разошлось бы, если оно там когда-нибудь изменится.
// FALLBACK_CEILING ниже — это просто щедрая, чисто UI-шная верхняя граница для
// выпадающего списка возраста; настоящий источник истины — собственная валидация
// бэкенда (BookingGuest.clean()/BookingSerializer.validate(), 0..get_max_child_age()),
// и она покажет реальный лимит в своём сообщении об ошибке, если выбранный возраст
// окажется слишком большим.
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
