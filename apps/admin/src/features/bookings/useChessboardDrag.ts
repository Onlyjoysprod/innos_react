import { useCallback, useState } from 'react'
import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'
import { addDays, daysBetween } from '../../shared/utils/date'
import type { ChessboardDragState, DragGestureStart } from './chessboardDragTypes'

// Насколько близко к краю скролл-контейнера должен находиться указатель,
// чтобы включился автоскролл (показывает больше ТЕКУЩЕГО месяца —
// переключение месяцев теперь происходит не так, см. MonthNavHoldRing/
// checkMonthNavHold ниже).
const EDGE_MARGIN_PX = 24
const EDGE_SCROLL_STEP_PX = 8
const TICK_INTERVAL_MS = 50
// Сколько указатель должен удерживаться на шевроне навигации по месяцам во
// время активного перетаскивания, прежде чем сработает переключение —
// «удержание для подтверждения» (по аналогии с «удерживайте X, чтобы
// пропустить»), намеренно отделено от случайного скольжения по краю
// экрана, которое раньше вызывало переключение месяца через автоскролл.
const MONTH_HOLD_DURATION_MS = 500
// Указатель, который ненадолго покидает шеврон (дрожание, неточное
// касание пальцем) и возвращается в течение этого окна, не теряет
// прогресс — сбрасывает кольцо только по-настоящему устойчивый уход в
// сторону.
const REHOVER_GRACE_MS = 150

export interface PendingBookingMove {
  bookingId: number
  datesOverride: [string, string]
  unitOverride: { unitId: number; unitName: string } | null
}

// Рендерится как заполняющееся кольцо поверх того шеврона, который сейчас
// удерживается — direction/rect указывают, какая это кнопка и куда его
// привязать, progress — от 0 до 1 для доли заполнения.
export interface MonthNavHoldState {
  direction: 1 | -1
  progress: number
  rect: DOMRect
}

interface UseChessboardDragOptions {
  onNavigateMonth: (direction: 1 | -1) => void
  resolveUnitName: (unitId: number) => string
  // Локальная проверка пересечения по уже загруженным данным occupancy
  // (текущий видимый месяц, любой юнит) на лучшее усилие — позволяет
  // перетаскиванию, для которого коллизия уже известна, пропустить модалку
  // подтверждения и просто откатиться, вместо того чтобы открывать её
  // только для того, чтобы бэкенд отклонил её мгновением позже. Возвращает
  // true, если данных для проверки нет (например, точка сброса оказалась
  // за пределами уже загруженного диапазона дат после автоматического
  // переключения месяца) — это означает «нельзя определить, пусть решает
  // бэкенд», а не «точно безопасно». requestedEarlyCheckin/
  // requestedLateCheckout — это собственные флаги ПЕРЕТАСКИВАЕМОГО
  // бронирования (а не целевого диапазона) — is_early_checkin_allowed/
  // is_late_checkout_allowed перепроверяют их при каждом сохранении
  // независимо от того, что реально изменилось, так что перемещение/
  // изменение размера должно предсказывать и это, а не только обычное
  // пересечение по ночам.
  isRangeAvailable: (
    unitId: number,
    checkIn: string,
    checkOut: string,
    excludeBookingId: number,
    requestedEarlyCheckin: boolean,
    requestedLateCheckout: boolean,
  ) => boolean
}

function clampResizeDeltaDays(
  rawDelta: number,
  edge: 'start' | 'end',
  block: BookingBlockData,
  neighborBefore: BookingBlockData | undefined,
  neighborAfter: BookingBlockData | undefined,
): number {
  if (edge === 'start') {
    if (rawDelta >= 0 || !neighborBefore) return rawDelta
    // Совпадение день-в-день с чекаутом neighborBefore обычно допустимо
    // (обычный turnover), ЕСЛИ ТОЛЬКО не срабатывает одно из двух правил
    // бэкенда: у neighborBefore есть одобренный поздний выезд
    // (departureCutoff false — он реально удерживает номер весь этот
    // день), ИЛИ у этого блока есть одобренный ранний заезд —
    // is_early_checkin_allowed отклоняет ЛЮБОЙ чужой чекаут, попадающий на
    // его чек-ин, независимо от флагов того другого бронирования.
    // Достаточно любого из этих двух условий, чтобы сдвинуть самый ранний
    // допустимый чек-ин на день позже.
    const earliestCheckIn =
      !neighborBefore.departureCutoff || block.requestedEarlyCheckin
        ? addDays(neighborBefore.checkOut, 1)
        : neighborBefore.checkOut
    const minDelta = Math.min(daysBetween(block.checkIn, earliestCheckIn), 0)
    return Math.max(rawDelta, minDelta)
  }
  if (rawDelta <= 0 || !neighborAfter) return rawDelta
  // Зеркально отражает случай с начальным краем выше: собственный
  // одобренный ранний заезд neighborAfter (arrivalCutoff false) ИЛИ
  // собственный одобренный поздний выезд этого блока
  // (is_late_checkout_allowed, безусловно относительно флагов
  // neighborAfter) — каждое из этих условий независимо исключает касание
  // дня чек-ина neighborAfter.
  const latestCheckOut =
    !neighborAfter.arrivalCutoff || block.requestedLateCheckout
      ? addDays(neighborAfter.checkIn, -1)
      : neighborAfter.checkIn
  const maxDelta = Math.max(daysBetween(block.checkOut, latestCheckOut), 0)
  return Math.min(rawDelta, maxDelta)
}

// Высоты строк не одинаковы (строки-заголовки групп разбивают строки
// элементов), поэтому то, над каким юнитом находится указатель, нужно
// определять по реальным DOM-rect'ам (data-row-key, проставляется
// ChessboardGrid), а не по фиксированному индексу/шагу строки.
function resolveTargetRow(clientY: number): { unitId: number; rect: DOMRect } | null {
  const rows = document.querySelectorAll<HTMLElement>('[data-row-key]')
  for (const rowEl of rows) {
    const rect = rowEl.getBoundingClientRect()
    if (clientY >= rect.top && clientY <= rect.bottom) {
      const key = rowEl.dataset.rowKey
      if (key != null) return { unitId: Number(key), rect }
    }
  }
  return null
}

// Читает, какая календарная дата реально отрендерена под данной экранной
// x-координатой (data-column-key, проставляется на ячейках заголовка
// ChessboardGrid) — вся математика дат ниже строится именно на этом, а не
// на накопленных пиксельных дельтах, потому что дельта, отслеживаемая
// относительно фиксированной опорной точки (например, шеврона навигации
// по месяцам, используемого для переключения), теряет смысл, как только
// колонки под ней заменяются совершенно другим месяцем: шеврон вообще не
// находится над какой-либо колонкой даты, так что «N пикселей от
// шеврона» больше не соответствует «N дней от того места, откуда
// начали», как только вы снова оказываетесь над сеткой. Чтение реальной
// отрендеренной даты напрямую по своей природе от этого не зависит, и как
// бонус больше не требует никакой компенсации позиции скролла —
// getBoundingClientRect() уже отражает то, что сейчас прокручено в
// видимую область.
function resolveTargetColumn(clientX: number): { dateKey: string; rect: DOMRect } | null {
  const cols = document.querySelectorAll<HTMLElement>('[data-column-key]')
  for (const colEl of cols) {
    const rect = colEl.getBoundingClientRect()
    if (clientX >= rect.left && clientX <= rect.right) {
      const key = colEl.dataset.columnKey
      if (key) return { dateKey: key, rect }
    }
  }
  return null
}

function rectContainsPoint(rect: DOMRect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

// Владеет всем жизненным циклом перетаскивания бронирования на шахматке
// (изменение размера за край или top-drag всего бронирования на новые
// даты/в другой юнит) на уровне DashboardChessboard, а не внутри
// отдельного BookingBlock — перетаскивание может пересечь границу месяца
// (через жест удержания на шевроне, который автоматически переключает
// видимый месяц), это перезапрашивает occupancy и может размонтировать тот
// самый экземпляр BookingBlock, который начал жест. Хранение живого
// состояния здесь означает, что оно переживёт это независимо от того,
// какая строка/месяц сейчас на экране.
export function useChessboardDrag({ onNavigateMonth, resolveUnitName, isRangeAvailable }: UseChessboardDragOptions) {
  const [drag, setDrag] = useState<ChessboardDragState | null>(null)
  const [pendingMove, setPendingMove] = useState<PendingBookingMove | null>(null)
  const [monthNavHold, setMonthNavHold] = useState<MonthNavHoldState | null>(null)

  const startDrag = useCallback(
    (gesture: DragGestureStart) => {
      const { kind, edge, block, unitId, neighborBefore, neighborAfter, originRect, startClientX, startClientY, cellWidth } =
        gesture

      const container = document.querySelector<HTMLElement>('[data-chessboard-scroll]')
      let lastClientX = startClientX
      let lastClientY = startClientY
      let holdDirection: 1 | -1 | null = null
      let holdStartedAt = 0
      // Устанавливается в момент, когда указатель покидает шеврон во время
      // удержания — null, пока действительно наведён (или в состоянии
      // простоя). Используется, чтобы дать короткое льготное окно перед
      // фактическим сбросом кольца, чтобы кратковременное дрожание за
      // пределами кнопки не сбрасывало прогресс.
      let hoverLostAt: number | null = null
      // Направление, для которого переключение уже сработало в ТЕКУЩЕЙ
      // сессии наведения — блокирует немедленный перезапуск кольца и
      // автоповтор каждые MONTH_HOLD_DURATION_MS, пока указатель всё ещё
      // наведён. Сбрасывается только когда указатель по-настоящему уходит
      // (за пределы льготного окна) и возвращается — именно это заново
      // взводит удержание.
      let consumedDirection: 1 | -1 | null = null
      // Колонка даты, реально находящаяся под указателем в момент начала
      // жеста — фиксированная опорная точка, относительно которой
      // измеряется каждая последующая дельта, в реальных календарных днях
      // (см. resolveTargetColumn выше — почему это заменило отслеживание
      // пиксельной дельты).
      const startColumn = resolveTargetColumn(startClientX)
      // Последняя успешно вычисленная дельта на основе колонки —
      // используется без изменений, пока указатель находится вне всех
      // колонок дат (над закреплённой полосой подписей строк, над
      // шевронами, вообще вне сетки), чтобы предполагаемая цель
      // бессмысленно не прыгала; ожидается, что пользователь вернётся над
      // сетку перед отпусканием.
      let lastValidDeltaDays = 0
      // Та же идея — для собственного поиска ФИКСИРОВАННОГО края в ветке
      // resize ниже: то, во что в последний раз разрешились живые
      // left+offset фиксированной колонки, используется без изменений на
      // тике, когда запрос возвращает пусто (например, фиксированная дата
      // реально вне отрендеренного месяца), вместо отката к снапшоту
      // originRect на момент начала жеста — этот замороженный снапшот
      // перестаёт соответствовать живой колонке в тот момент, когда сетка
      // прокручивается посреди перетаскивания (автоскролл по краю во время
      // самого resize, либо touch-скролл), так что поиск fixedCol,
      // вернувший пусто на один тик сразу после того, как уже произошёл
      // скролл, иначе заставил бы фиксированный край заметно откатиться на
      // позицию до скролла на этот тик — реальный, зарегистрированный
      // глюк «противоположный край на мгновение сжимается».
      let lastFixedPx: number | null = null

      const computeState = (clientX: number, clientY: number): ChessboardDragState => {
        const targetColumn = resolveTargetColumn(clientX)
        if (startColumn && targetColumn) {
          lastValidDeltaDays = daysBetween(startColumn.dateKey, targetColumn.dateKey)
        }
        const rawDeltaDays = lastValidDeltaDays
        const dyPx = clientY - startClientY

        if (kind === 'resize') {
          const deltaDays = clampResizeDeltaDays(rawDeltaDays, edge as 'start' | 'end', block, neighborBefore, neighborAfter)
          const deltaPx = deltaDays * cellWidth

          // ФИКСИРОВАННЫЙ край (тот, который НЕ перетаскивается) заново
          // вычисляется из живой отрендеренной колонки даты на каждом
          // тике, а не из снапшота originRect на момент начала жеста —
          // originRect.left это одноразовый захват координаты viewport,
          // поэтому как только сетка прокручивается по горизонтали
          // посреди перетаскивания (автоскролл по краю ниже, либо
          // touch-скролл на мобильном), этот замороженный пиксель больше
          // не совпадает с той же календарной датой, и фиксированный край
          // заметно уплывает вместе со скроллом вместо того, чтобы
          // оставаться привязанным к своему реальному дню
          // чек-ина/чек-аута. Самому originRect.width такое исправление
          // не нужно — ширина элемента не зависит от скролла предка,
          // только его позиция. Повторяет ту же формулу смещения, которую
          // BookingBlock.tsx использует для своих статичных left/width,
          // чтобы превью и осевший блок всегда попадали на один и тот же
          // пиксель.
          //
          // Эти два случая с false-cutoff НЕ симметричны, хотя и выглядят
          // зеркальными. Одобренный ранний заезд (arrivalCutoff false)
          // никогда не меняет, какой колонке принадлежит чек-ин — данные
          // об занятости дня всё равно начинаются именно в этот день,
          // подавляется только половинное деление — поэтому смещение 0 от
          // левого края этой колонки всегда верно. Одобренный ПОЗДНИЙ
          // выезд (departureCutoff false) устроен иначе:
          // get_occupancy_by_unit тогда помечает сам check_out как
          // занятый, так что последний день диапазона (endIndex) — это и
          // есть check_out — fixedCol здесь разрешается в колонку того же
          // дня, а настоящий правый край блока находится на его ПРАВОЙ
          // границе, а не на левой. Повторное использование смещения 0
          // здесь (по аналогии со стороной заезда) сдвигало фиксированный
          // край на целый cellWidth слишком влево — это проявлялось как
          // визуальный сдвиг всего бронирования влево при изменении
          // размера противоположного (чек-ин) края конкретно у
          // бронирования с ранним заездом и поздним выездом одновременно.
          // (У чекаута, обрезанного границей месяца, а не одобренным
          // поздним выездом, тоже departureCutoff false, но тогда
          // block.checkOut вообще отсутствует в dayKeys — fixedCol
          // возвращает null, и это обрабатывает fallback ниже, так что
          // эта ветка с cellWidth срабатывает только для настоящего
          // случая позднего выезда.)
          const fixedDateKey = edge === 'start' ? block.checkOut : block.checkIn
          const fixedOffsetPx =
            edge === 'start'
              ? block.departureCutoff
                ? cellWidth / 2
                : cellWidth
              : block.arrivalCutoff
                ? cellWidth / 2
                : 0
          const fixedCol = document.querySelector<HTMLElement>(`[data-column-key="${fixedDateKey}"]`)
          if (fixedCol) lastFixedPx = fixedCol.getBoundingClientRect().left + fixedOffsetPx
          const fixedPx = lastFixedPx

          const widthPx = edge === 'start' ? originRect.width - deltaPx : originRect.width + deltaPx
          const leftPx =
            edge === 'start'
              ? (fixedPx != null ? fixedPx - widthPx : originRect.left + deltaPx)
              : (fixedPx ?? originRect.left)
          return {
            ...gesture,
            deltaDays,
            targetUnitId: unitId,
            leftPx,
            topPx: originRect.top,
            widthPx,
            heightPx: originRect.height,
          }
        }

        const targetRow = resolveTargetRow(clientY)
        const targetUnitId = targetRow?.unitId ?? unitId
        // Без ограничения даже в пределах исходного юнита — так же, как и
        // при перемещении между юнитами, единственная защита —
        // isRangeAvailable в момент сброса. Ограничение здесь раньше
        // останавливало перетаскивание намертво на первом соседе в той же
        // строке, вынуждая делать обход через другую строку, чтобы
        // передвинуть бронирование мимо него (визуально «врезаясь» в
        // него), даже когда фактическая цель за этим соседом была
        // совершенно свободна.
        const deltaDays = rawDeltaDays

        // Левый край визуального превью привязывается к реальной
        // DOM-колонке для даты, в которую разрешается эта дельта — к тому
        // же самому источнику истины, из которого читает сам
        // daysBetween()/deltaDays — так что то, что показывается во время
        // удержания, никогда не может разойтись с тем, что вычисляет
        // finishDrag() при отпускании (раньше это было сырое пиксельное
        // смещение от originRect.left, захваченное один раз в начале
        // жеста: после любого скролла посреди перетаскивания эта опорная
        // точка переставала соответствовать той же экранной дате, так что
        // превью могло оказаться со сдвигом до целого дня от колонки, в
        // которую реально разрешился указатель — реальный,
        // зарегистрированный баг, а не просто косметика, поскольку именно
        // по отрендеренной позиции пользователь судит о месте сброса).
        // Откатывается к сырому отслеживанию 1:1 только когда разрешённая
        // дата вообще сейчас не отрендерена (вне сетки/прокручена за
        // пределы видимого месяца) — тот же дух «нельзя определить,
        // сохраняем последнее визуальное состояние», что и у
        // lastValidDeltaDays выше.
        //
        // Привязка к голому левому краю колонки (более ранняя версия
        // этого исправления) была избыточной коррекцией: отрендеренные
        // края каждого блока смещены на ПОЛОВИНУ ячейки внутрь дня
        // чек-ина/чек-аута, а не стоят на самой границе ячейки — именно
        // это оставляет место для блока turnover'а в тот же день на
        // другой половине (см. BookingBlock.tsx, который вычисляет свой
        // `left` точно так же: startIndex*cellWidth + arrivalOffset).
        // Только одобренный ранний заезд занимает ВСЮ ячейку чек-ина
        // (arrivalCutoff равен false именно в этом случае) — это деление
        // половина/целая ячейка — свойство ЭТОГО бронирования, не
        // зависящее от перетаскивания его на новые даты, поэтому
        // block.arrivalCutoff (уже вычисленный groupBookingBlocks для
        // перетаскиваемого блока) переиспользуется как есть, а не
        // выводится заново здесь.
        //
        // Привязка реально работает только пока указатель находится хоть
        // где-то над сеткой (границы контейнера, а не только «над
        // колонкой даты» — закреплённая полоса подписей строк тоже
        // считается, так же как и собственная логика «оставаться на
        // месте» у lastValidDeltaDays выше). Как только указатель
        // полностью покидает сетку — например, перетаскивание в пустую
        // область страницы для отмены перемещения — привязка к
        // замороженной последней известной колонке оставила бы превью
        // застывшим на месте, пока курсор продолжает двигаться, что
        // выглядит как поломка; вместо этого сырое отслеживание 1:1 там
        // держит превью визуально приклеенным к курсору, что
        // соответствует собственной обработке finishDrag «отпущено вне
        // сетки = отмена» (замороженная дата уже не важна, как только
        // курсор снаружи).
        const isOverGrid = container != null && rectContainsPoint(container.getBoundingClientRect(), clientX, clientY)
        const previewCheckIn = addDays(block.checkIn, deltaDays)
        const previewCol = isOverGrid
          ? document.querySelector<HTMLElement>(`[data-column-key="${previewCheckIn}"]`)
          : null
        const arrivalOffsetPx = block.arrivalCutoff ? cellWidth / 2 : 0
        const leftPx = previewCol
          ? previewCol.getBoundingClientRect().left + arrivalOffsetPx
          : originRect.left + (clientX - startClientX)
        // Вертикальная позиция по-прежнему привязывается к центру
        // наведённой строки, когда указатель над настоящей строкой —
        // иначе откатывается к сырому отслеживанию 1:1 между строками/над
        // закреплённым заголовком/вообще вне сетки.
        const topPx = targetRow
          ? targetRow.rect.top + (targetRow.rect.height - originRect.height) / 2
          : originRect.top + dyPx
        return {
          ...gesture,
          deltaDays,
          targetUnitId,
          leftPx,
          topPx,
          widthPx: originRect.width,
          heightPx: originRect.height,
        }
      }

      // Обычный скролл для показа большего количества текущего месяца —
      // без смены месяца, и без дополнительного учёта для математики
      // дат: следующий вызов resolveTargetColumn просто прочитает то, что
      // реально на экране после скролла. Возвращает, действительно ли
      // произошёл скролл, чтобы вызывающий код пересчитывал превью
      // перетаскивания только когда что-то сдвинулось.
      const runEdgeScroll = (clientX: number, clientY: number): boolean => {
        if (!container) return false
        const rect = container.getBoundingClientRect()
        // Одной только проверки clientX относительно левого/правого края
        // контейнера недостаточно — на мобильных шевроны навигации по
        // месяцам расположены прямо над сеткой и могут по горизонтали
        // оказаться в пределах EDGE_MARGIN_PX от её левого края, хотя и
        // находятся в совершенно отдельной строке. Требование, чтобы
        // указатель также находился в вертикальных границах самого
        // контейнера — это то, что не даёт наведению на шеврон
        // одновременно запускать скролл.
        if (clientY < rect.top || clientY > rect.bottom) return false
        if (clientX < rect.left + EDGE_MARGIN_PX && container.scrollLeft > 0) {
          container.scrollLeft = Math.max(0, container.scrollLeft - EDGE_SCROLL_STEP_PX)
          return true
        }
        if (clientX > rect.right - EDGE_MARGIN_PX && container.scrollLeft + container.clientWidth < container.scrollWidth) {
          container.scrollLeft = Math.min(container.scrollWidth, container.scrollLeft + EDGE_SCROLL_STEP_PX)
          return true
        }
        return false
      }

      // Намеренное переключение месяца по принципу «удержание для
      // подтверждения» — указатель должен находиться именно на самом
      // шевроне (а не просто где-то рядом с краем экрана) в течение
      // MONTH_HOLD_DURATION_MS. Потеря шеврона сбрасывает прогресс только
      // после REHOVER_GRACE_MS отсутствия (быстрое дрожание за пределы
      // кнопки и обратно ничего не стоит); устойчивый уход в сторону
      // сбрасывает его. Срабатывание переключения само по себе НЕ
      // перезапускает кольцо — продолжение наведения после этого держит
      // его пустым/в простое, а не автоповторяет каждые
      // MONTH_HOLD_DURATION_MS, что ощущалось как неконтролируемое
      // перелистывание месяцев. Чтобы сработать снова, нужно реально
      // покинуть шеврон (за пределы льготного окна) и вернуться. Само
      // переключение не требует никакого учёта для математики дат — оно
      // просто меняет, какие колонки отрендерены, а resolveTargetColumn
      // подхватывает это самостоятельно.
      const checkMonthNavHold = (clientX: number, clientY: number) => {
        const prevBtn = document.querySelector<HTMLElement>('[data-month-nav="prev"]')
        const nextBtn = document.querySelector<HTMLElement>('[data-month-nav="next"]')
        let hovered: { direction: 1 | -1; rect: DOMRect } | null = null
        if (prevBtn) {
          const rect = prevBtn.getBoundingClientRect()
          if (rectContainsPoint(rect, clientX, clientY)) hovered = { direction: -1, rect }
        }
        if (!hovered && nextBtn) {
          const rect = nextBtn.getBoundingClientRect()
          if (rectContainsPoint(rect, clientX, clientY)) hovered = { direction: 1, rect }
        }

        if (!hovered) {
          if (holdDirection !== null) {
            if (hoverLostAt === null) {
              hoverLostAt = Date.now()
            } else if (Date.now() - hoverLostAt > REHOVER_GRACE_MS) {
              holdDirection = null
              hoverLostAt = null
              consumedDirection = null
              setMonthNavHold(null)
            }
            // иначе: всё ещё в пределах льготного окна — оставляем всё как
            // есть, включая последний отображённый прогресс кольца.
          }
          return
        }

        hoverLostAt = null
        // Уже сработало для этой конкретной сессии наведения — остаёмся в
        // простое (без кольца), пока указатель реально не уйдёт и это не
        // сбросится выше.
        if (consumedDirection === hovered.direction) return

        if (holdDirection !== hovered.direction) {
          holdDirection = hovered.direction
          holdStartedAt = Date.now()
        }
        const elapsed = Date.now() - holdStartedAt
        if (elapsed >= MONTH_HOLD_DURATION_MS) {
          onNavigateMonth(hovered.direction)
          consumedDirection = hovered.direction
          setMonthNavHold(null)
          return
        }
        setMonthNavHold({ direction: hovered.direction, progress: elapsed / MONTH_HOLD_DURATION_MS, rect: hovered.rect })
      }

      setDrag(computeState(startClientX, startClientY))

      const onMove = (moveEvent: PointerEvent) => {
        lastClientX = moveEvent.clientX
        lastClientY = moveEvent.clientY
        setDrag(computeState(moveEvent.clientX, moveEvent.clientY))
      }

      // Неподвижное удержание (автоскролл по краю или шеврон навигации по
      // месяцам) должно продолжать прогрессировать без дальнейших
      // pointermove — один только обработчик pointermove больше никогда
      // не сработает, как только указатель перестанет двигаться.
      const tick = () => {
        const scrolled = runEdgeScroll(lastClientX, lastClientY)
        // Удержание-для-переключения-месяца — жест, актуальный только для
        // move — при resize-перетаскивании указателю незачем оказываться
        // рядом с шевронами, но на тесном мобильном экране он всё равно
        // может там оказаться, гоняясь за зоной автоскролла по краю выше,
        // и случайное переключение месяца посреди resize было бы куда
        // разрушительнее, чем посреди move (move и так отслеживает
        // юнит/дату по реальному поиску колонки независимо от того, какой
        // месяц показан; ограничение по соседям при resize вычисляется
        // относительно данных occupancy ИСХОДНОГО месяца, которые
        // переключение месяца сделало бы недействительными из-под него).
        if (kind === 'move') checkMonthNavHold(lastClientX, lastClientY)
        if (scrolled) setDrag(computeState(lastClientX, lastClientY))
      }
      const tickInterval = setInterval(tick, TICK_INTERVAL_MS)

      const finishDrag = (finalClientX: number, finalClientY: number) => {
        document.removeEventListener('pointermove', onMove)
        document.removeEventListener('pointerup', onUp)
        document.removeEventListener('pointercancel', onUp)
        clearInterval(tickInterval)
        setMonthNavHold(null)

        const finalState = computeState(finalClientX, finalClientY)

        // pointerup всегда синтезирует «click» на том элементе, что
        // находится под курсором в этот момент — собственный
        // stopPropagation этого pointerdown никак не затрагивает это
        // отдельное, более позднее событие. Без этого такой click доходит
        // до того, что под курсором при отпускании: до собственного
        // onClick этого же блока, до совершенно другого бронирования или
        // до пустой ячейки — поглощение одного клика на фазе capture,
        // чтобы он не дошёл ни до одного обработчика, — это стандартное
        // исправление.
        const suppressNextClick = (clickEvent: MouseEvent) => {
          clickEvent.stopPropagation()
          clickEvent.preventDefault()
        }
        document.addEventListener('click', suppressNextClick, { capture: true, once: true })
        // Синтетический click не гарантированно срабатывает (краевые
        // случаи pointer capture, некоторые touch-пути) — когда он не
        // срабатывает, обработчик `once: true` выше никогда не снимается и
        // вместо этого поглощает ПЕРВЫЙ несвязанный клик, который случится
        // позже, например по кнопке «Сохранить»/«Отмена» в модалке
        // подтверждения, вынуждая пользователя кликать дважды. Реальный
        // синтетический click (когда он всё же срабатывает) диспатчится
        // синхронно сразу после pointerup, задолго до выполнения этого
        // колбэка из очереди задач, так что это чисто подстраховка.
        setTimeout(() => document.removeEventListener('click', suppressNextClick, { capture: true }), 0)

        // Отпускание полностью вне сетки шахматки (например,
        // перетаскивание бронирования за пределы таблицы и отпускание над
        // остальной частью страницы) должно вести себя точно так же, как
        // сброс над недопустимой ячейкой — откатиться на место, — а не
        // открывать модалку подтверждения, используя устаревшие
        // строку/колонку, разрешённые в последний раз ещё над сеткой. Но
        // только для kind: 'move' — мобильный экран достаточно тесен,
        // чтобы погоня за зоной автоскролла по краю при RESIZE-
        // перетаскивании легко выталкивала палец за собственные границы
        // контейнера (там нет отдельной строки, в которую можно
        // «провалиться», как при move, так что и откатываться не к
        // чему). computeState там уже корректно деградирует через
        // lastValidDeltaDays, так что дельта finalState — это именно то,
        // что должно быть зафиксировано, независимо от того, где оказался
        // указатель.
        const droppedOutsideGrid = !container || !rectContainsPoint(container.getBoundingClientRect(), finalClientX, finalClientY)

        if ((droppedOutsideGrid && kind === 'move') || (finalState.deltaDays === 0 && finalState.targetUnitId === unitId)) {
          setDrag(null)
          return
        }

        if (kind === 'resize') {
          const nextCheckIn = edge === 'start' ? addDays(block.checkIn, finalState.deltaDays) : block.checkIn
          const nextCheckOut = edge === 'end' ? addDays(block.checkOut, finalState.deltaDays) : block.checkOut
          if (
            daysBetween(nextCheckIn, nextCheckOut) < 1 ||
            !isRangeAvailable(
              unitId,
              nextCheckIn,
              nextCheckOut,
              block.bookingId,
              block.requestedEarlyCheckin,
              block.requestedLateCheckout,
            )
          ) {
            setDrag(null)
            return
          }
          // Удерживается (не очищается) — визуальное превью остаётся на
          // месте, пока открыта модалка подтверждения, очищается только
          // через closeConfirm(). Ошибка, которую это исправляет: раньше
          // состояние перетаскивания сбрасывалось при pointerup, из-за
          // чего блок визуально откатывался назад в тот же момент, когда
          // открывалась модалка.
          setDrag(finalState)
          setPendingMove({ bookingId: block.bookingId, datesOverride: [nextCheckIn, nextCheckOut], unitOverride: null })
          return
        }

        const nextCheckIn = addDays(block.checkIn, finalState.deltaDays)
        const nextCheckOut = addDays(block.checkOut, finalState.deltaDays)
        if (
          !isRangeAvailable(
            finalState.targetUnitId,
            nextCheckIn,
            nextCheckOut,
            block.bookingId,
            block.requestedEarlyCheckin,
            block.requestedLateCheckout,
          )
        ) {
          setDrag(null)
          return
        }
        setDrag(finalState)
        setPendingMove({
          bookingId: block.bookingId,
          datesOverride: [nextCheckIn, nextCheckOut],
          unitOverride:
            finalState.targetUnitId === unitId
              ? null
              : { unitId: finalState.targetUnitId, unitName: resolveUnitName(finalState.targetUnitId) },
        })
      }

      // pointercancel (касание прервано системным жестом, переключением
      // вкладки браузера посреди перетаскивания и т.п.) завершает жест
      // точно так же, как pointerup — иначе эти обработчики могут
      // пережить само нажатие мышью/касанием, и СЛЕДУЮЩАЯ, никак не
      // связанная активность указателя будет ошибочно распознана как
      // продолжение этого перетаскивания. В сочетании с
      // setPointerCapture на самом хэндле (BookingBlock.tsx),
      // pointerup/pointercancel гарантированно сработают, даже если
      // отпускание произойдёт вне элемента или за пределами окна.
      const onUp = (upEvent: PointerEvent) => finishDrag(upEvent.clientX, upEvent.clientY)
      document.addEventListener('pointermove', onMove)
      document.addEventListener('pointerup', onUp, { once: true })
      document.addEventListener('pointercancel', onUp, { once: true })
    },
    [resolveUnitName, onNavigateMonth, isRangeAvailable],
  )

  const closeConfirm = useCallback(() => {
    setPendingMove(null)
    setDrag(null)
  }, [])

  return { drag, pendingMove, startDrag, closeConfirm, monthNavHold }
}
