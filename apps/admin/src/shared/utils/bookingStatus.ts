// Подтверждённые бронирования не получают свой единый цвет — согласно собственным
// указаниям бэкенда, владельцу при беглом взгляде на самом деле важен факт оплаты
// (amount_due), а не сама метка статуса: подтверждённое бронирование с оставшимся
// балансом (депозит оплачен, остальное — при заезде) должно выглядеть иначе, чем
// полностью рассчитанное, хотя оба они `confirmed`.
//
// Передавайте `amountDue: undefined` (в отличие от `null`/числа), когда вызывающий
// код действительно не знает состояние оплаты — тогда используется нейтральный
// цвет "confirmed" вместо угадывания зелёного. Это было нужно для компактного блока
// шахматки на дашборде до 2026-07-21 (occupancy тогда ещё не нёс amount_due);
// теперь occupancy тоже его включает, так что этот путь срабатывает, только если
// у будущего вызывающего кода есть какая-то другая причина не знать это значение.
export function getBookingStatusColorName(status: string | undefined, amountDue: string | number | null | undefined): string {
  switch (status) {
    case 'awaiting_payment':
      return 'orange'
    case 'pending':
      return 'yellow'
    case 'confirmed': {
      if (amountDue === undefined) return 'teal'
      const due = amountDue != null ? Number(amountDue) : 0
      return due > 0 ? 'blue' : 'green'
    }
    case 'completed':
      return 'gray'
    case 'canceled':
      return 'red'
    default:
      return 'gray'
  }
}

// gray-2 воспринимается слишком близко к фону страницы по умолчанию, чтобы
// восприниматься как затенённая ячейка/блок — сдвинуто на один оттенок темнее
// остальных.
const BACKGROUND_SHADE: Record<string, string> = { gray: '3' }

export function getBookingStatusBackground(colorName: string): string {
  const shade = BACKGROUND_SHADE[colorName] ?? '2'
  return `var(--mantine-color-${colorName}-${shade})`
}
