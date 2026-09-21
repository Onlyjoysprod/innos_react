// Общая форма "занятого дня" — соответствует и полю `occupied` по дням в календаре
// rate-plan, и дням из endpoint'а occupancy на дашборде.
export interface OccupiedDay {
  booking_id?: number
  guest_name?: string | null
  check_in?: string
  check_out?: string
  status?: string
  total_price?: number
  paid_amount?: number
  service_fee_paid_amount?: number
  amount_due?: number
  currency?: string
  guests_need_reconciliation?: boolean
  requested_early_checkin?: boolean
  requested_late_checkout?: boolean
}

export interface BookingBlock {
  bookingId: number
  guestName: string
  checkIn: string
  checkOut: string
  status: string
  totalPrice: number | undefined
  paidAmount: number | undefined
  serviceFeePaidAmount: number | undefined
  amountDue: number | undefined
  currency: string | undefined
  guestsNeedReconciliation: boolean
  startIndex: number
  endIndex: number
  // Занятые дни всегда покрывают только *ночи* пребывания (check_in..check_out
  // не включая последний) — ячейки дня заезда и выезда каждая делится с тем,
  // кто выезжает/заезжает в этот же день. Поэтому сам блок рендерится только
  // в ПОЛОВИНУ своей первой и последней ячейки, например, пребывание 15→18
  // выглядит как [половина 15][16][17][половина 18], оставляя место для блока
  // однодневного оборота на другой половине. Эти флаги говорят, виден ли этот
  // половинный срез фактически в текущем окне dayKeys: true, когда настоящая дата
  // check_in/check_out совпадает с отрисованной колонкой дня, false, когда
  // прогон обрезан краем видимого месяца (заезд/выезд произошли вне этого
  // представления) — в этом случае блок вместо этого заполняет ячейку целиком,
  // чтобы не показывать ложный половинный срез на границе. Также false
  // (ячейка целиком, корректно) для одобренного позднего выезда: сетка занятости
  // тогда включает сам check_out (get_occupancy_by_unit), так что последний день
  // прогона И ЕСТЬ check_out — половинного среза там нет, поскольку гость
  // действительно ещё занимает номер большую часть этого дня. Одобренный ранний
  // заезд получает такую же обработку с ячейкой целиком на стороне заезда, даже
  // хотя сетка занятости не расширяется под него (get_occupancy_by_unit намеренно
  // ничего туда не добавляет — check_in в любом случае уже первый день прогона) —
  // это форсируется через requested_early_checkin ниже.
  arrivalCutoff: boolean
  departureCutoff: boolean
  // Собственные уже одобренные флаги раннего заезда/позднего выезда бронирования
  // (не выведенные из позиции, как arrivalCutoff/departureCutoff выше) — нужны
  // коду перетаскивания шахматки для предсказания двух правил бэкенда, которые
  // иначе вообще никак не отражаются в сетке занятых дней:
  // is_early_checkin_allowed отклоняет ЛЮБОЕ обновление бронирования, у которого
  // уже есть requested_early_checkin, независимо от того, что изменилось, если
  // check_out какого-то ДРУГОГО бронирования теперь приходится точно на его
  // check_in (независимо от собственных флагов этого другого бронирования) —
  // а is_late_checkout_allowed зеркалит это для requested_late_checkout против
  // check_in другого бронирования, приходящегося на check_out этого. Оба
  // перепроверяются при каждом сохранении, потому что сериализатор переносит
  // флаг из существующего экземпляра, даже когда payload обычного
  // перемещения/изменения размера его вообще не затрагивает.
  requestedEarlyCheckin: boolean
  requestedLateCheckout: boolean
}

// Схлопывает строку ячеек занятости по дням в один блок на каждый непрерывный
// прогон одного и того же booking_id, чтобы UI мог отрисовывать имя гостя один раз
// на бронирование, а не один раз на день. Дни бронирования всегда идут подряд
// по построению (check_in..check_out без пропусков), поэтому одинакового
// booking_id достаточно для обнаружения прогона — отдельная проверка смежности
// дат не нужна.
export function groupBookingBlocks(
  dayByDate: Record<string, OccupiedDay | null | undefined>,
  dayKeys: string[],
): BookingBlock[] {
  const blocks: BookingBlock[] = []
  let current: BookingBlock | null = null
  let currentEarlyCheckin = false

  const finalize = (block: BookingBlock, earlyCheckin: boolean) => {
    block.arrivalCutoff = dayKeys[block.startIndex] === block.checkIn && !earlyCheckin
    block.departureCutoff = dayKeys[block.endIndex + 1] === block.checkOut
    return block
  }

  for (let index = 0; index < dayKeys.length; index += 1) {
    const occupied = dayByDate[dayKeys[index]]
    if (occupied?.booking_id != null) {
      if (current && current.bookingId === occupied.booking_id) {
        current.endIndex = index
      } else {
        if (current) blocks.push(finalize(current, currentEarlyCheckin))
        currentEarlyCheckin = Boolean(occupied.requested_early_checkin)
        current = {
          bookingId: occupied.booking_id,
          guestName: occupied.guest_name ?? '',
          checkIn: occupied.check_in ?? dayKeys[index],
          checkOut: occupied.check_out ?? dayKeys[index],
          status: occupied.status ?? '',
          totalPrice: occupied.total_price,
          paidAmount: occupied.paid_amount,
          serviceFeePaidAmount: occupied.service_fee_paid_amount,
          amountDue: occupied.amount_due,
          currency: occupied.currency,
          guestsNeedReconciliation: Boolean(occupied.guests_need_reconciliation),
          startIndex: index,
          endIndex: index,
          arrivalCutoff: false,
          departureCutoff: false,
          requestedEarlyCheckin: currentEarlyCheckin,
          requestedLateCheckout: Boolean(occupied.requested_late_checkout),
        }
      }
    } else if (current) {
      blocks.push(finalize(current, currentEarlyCheckin))
      current = null
    }
  }
  if (current) blocks.push(finalize(current, currentEarlyCheckin))

  return blocks
}
