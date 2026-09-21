import { useEffect, useMemo } from 'react'
import { useWidgetAvailabilityRetrieve, WidgetAvailabilityRetrieveMode, type WidgetAvailabilityRetrieveParams } from '@innos/api'
import { addDays, toIsoDate } from './shared/date'

const AVAILABILITY_WINDOW_DAYS = 365

interface WidgetAvailabilityScope {
  unitId?: number
  hotelId?: number
  categoryId?: number
  /** Выбранная гостем дата заезда, если есть — открывает запрос в режиме checkout. */
  checkIn?: string | null
  /** Выбранная гостем дата выезда, если есть — используется только для повторной проверки выбора ниже. */
  checkOut?: string | null
  /** Фильтр mode=checkin — сужает до дат, на которые открыт ранний заезд. */
  earlyCheckin?: boolean
  /** Фильтр mode=checkout — сужает до дат, на которые открыт поздний выезд. */
  lateCheckout?: boolean
  /** Полностью пропустить оба запроса — например, для виджета каталога без поля даты для подсветки. */
  enabled?: boolean
  /**
   * Срабатывает, как только свежие данные доступности показывают, что текущий
   * checkIn/checkOut больше не валиден — например, переключение тумблера раннего
   * заезда/позднего выезда изменило то, что открыто в эти конкретные дни. Срабатывает только
   * при реальном несовпадении (проверяется по реальным результатам запроса, а не по догадке
   * "что-то изменилось"), поэтому его безопасно передавать всегда — он не сбросит выбор,
   * на который переключение тумблера на самом деле не повлияло.
   */
  onSelectionInvalid?: () => void
}

function useUnavailableDates(widgetKey: string, params: WidgetAvailabilityRetrieveParams, enabled: boolean) {
  const query = useWidgetAvailabilityRetrieve(widgetKey, params, { query: { enabled } })
  const dates = useMemo(() => new Set(query.data?.unavailable_dates ?? []), [query.data])
  return { dates, data: query.data }
}

/**
 * Заметка про бэкенд: валидность даты заезда и даты выезда — это по-настоящему разные
 * вычисления, а не переиспользование одного и того же набора — дата может быть заблокирована как заезд
 * (там уже начинается соседняя бронь), но всё ещё валидна как
 * выезд (этот гость как раз уезжает до стандартного времени прибытия того
 * соседа). Поэтому здесь выполняются два независимых запроса, а не переключение режима
 * одного запроса по фазе выбора: режим checkin всегда (как только `enabled`),
 * режим checkout дополнительно, как только выбран `checkIn` — остаётся живым даже
 * после того, как выбран и `checkOut`, чтобы более позднее переключение тумблера раннего/позднего
 * могло заново провалидировать оба конца уже завершённого выбора.
 */
export function useWidgetAvailability(widgetKey: string, scope: WidgetAvailabilityScope = {}) {
  const enabled = scope.enabled ?? true
  const todayIso = useMemo(() => toIsoDate(new Date()), [])

  const checkinDateFrom = todayIso
  const checkinDateTo = addDays(checkinDateFrom, AVAILABILITY_WINDOW_DAYS)
  const checkin = useUnavailableDates(
    widgetKey,
    {
      date_from: checkinDateFrom,
      date_to: checkinDateTo,
      mode: WidgetAvailabilityRetrieveMode.checkin,
      early_checkin: scope.earlyCheckin || undefined,
      unit_id: scope.unitId,
      hotel_id: scope.hotelId,
      category_id: scope.categoryId,
    },
    enabled,
  )

  const checkoutDateFrom = scope.checkIn ?? todayIso
  const checkoutDateTo = addDays(checkoutDateFrom, AVAILABILITY_WINDOW_DAYS)
  const checkout = useUnavailableDates(
    widgetKey,
    {
      date_from: checkoutDateFrom,
      date_to: checkoutDateTo,
      mode: WidgetAvailabilityRetrieveMode.checkout,
      check_in: scope.checkIn ?? undefined,
      late_checkout: scope.lateCheckout || undefined,
      unit_id: scope.unitId,
      hotel_id: scope.hotelId,
      category_id: scope.categoryId,
    },
    enabled && Boolean(scope.checkIn),
  )

  // Перепроверяется при поступлении свежих данных для любого из запросов (то есть каждый раз,
  // когда переключение тумблера реально разрешается) — намеренно зависит от самих результатов
  // запросов, а не от значений checkIn/checkOut, поэтому это никогда не срабатывает
  // просто потому, что гость посреди выбора нового диапазона.
  useEffect(() => {
    if (!scope.onSelectionInvalid || !scope.checkIn) return
    const checkInBlocked = checkin.dates.has(scope.checkIn)
    const checkOutBlocked = Boolean(scope.checkOut) && checkout.dates.has(scope.checkOut!)
    if (checkInBlocked || checkOutBlocked) {
      scope.onSelectionInvalid()
    }
    // Намеренно ограничено этими двумя наборами данных — см. комментарий выше.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkin.data, checkout.data])

  const isSelectingCheckout = Boolean(scope.checkIn) && !scope.checkOut
  const inWindow = (date: string, from: string, to: string) => date >= from && date <= to

  // Дата за пределами загруженного окна (до заезда на стороне выезда,
  // или просто за годовым горизонтом с любой стороны) означает "у нас нет
  // данных, что это нормально" — считаем заблокированной, а не молча разрешённой.
  // Кроме того, выезд никогда не может оказаться на дате заезда или раньше неё
  // (проживание с нулём/отрицательным числом ночей), что бэкенд не просят контролировать.
  const isAvailable = (date: string) => {
    if (isSelectingCheckout) {
      // Сама дата заезда остаётся кликабельной (не исключается), даже несмотря на то,
      // что это не настоящий кандидат на выезд — собственная логика диапазонов @mantine/dates
      // (useDatesState.onDateChange) уже сбрасывает выбор до
      // [null, null] при повторном клике на ту же дату во время выбора
      // выезда, но только если день не отрендерен `disabled`. Исключение
      // её здесь молча проглотило бы этот клик и заставило бы гостя
      // сначала завершить выбор выезда (или закрыть/открыть поле заново), просто чтобы
      // начать заново с другой даты заезда.
      if (date === scope.checkIn) return true
      if (date < scope.checkIn!) return false
      return inWindow(date, checkoutDateFrom, checkoutDateTo) && !checkout.dates.has(date)
    }
    return inWindow(date, checkinDateFrom, checkinDateTo) && !checkin.dates.has(date)
  }

  return {
    excludeDate: (date: string) => !isAvailable(date),
    getDayProps: (date: string) => {
      // Выбранная конечная точка (точки) получает сплошную заливку — отличную от обычных
      // "доступных" дней — тот же зелёный оттенок, просто более насыщенный.
      if (date === scope.checkIn || date === scope.checkOut) {
        return { style: { backgroundColor: 'var(--mantine-color-green-6)', color: 'var(--mantine-color-white)' } }
      }
      return isAvailable(date) ? { style: { backgroundColor: 'var(--mantine-color-green-1)', color: 'var(--mantine-color-green-9)' } } : {}
    },
  }
}
