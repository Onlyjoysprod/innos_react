import { Box, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getBookingStatusBackground, getBookingStatusColorName } from '../../shared/utils/bookingStatus'
import { currencySymbol, formatNumber } from '../../shared/utils/currency'
import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'
import { BookingDetailsOverlay } from './BookingDetailsOverlay'
import type { DragGestureStart } from './chessboardDragTypes'

interface BookingBlockProps {
  block: BookingBlockData
  unitId: number
  cellWidth: number
  // Соседние брони в той же строке юнита (уже отсортированы по позиции —
  // см. blocks.map в DashboardChessboard), используются, чтобы останавливать
  // drag ровно на границе того, что реально приняло бы создание брони, вместо
  // того чтобы позволять пользователю тащить в пересечение и узнавать об этом
  // только когда EditDatesModal/backend его отклонит. Undefined на любом
  // конце строки.
  neighborBefore?: BookingBlockData
  neighborAfter?: BookingBlockData
  // True, пока именно ЭТА бронь ресайзится/перемещается — живое состояние
  // drag теперь живёт на уровень выше (DashboardChessboard, см.
  // useChessboardDrag), специально чтобы оно переживало смену месяца
  // посреди drag, даже если этот конкретный экземпляр/строка исчезает из
  // свежезагруженных данных занятости за месяц. Этот экземпляр просто
  // прячет себя, пока это происходит; hook drag вместо этого рендерит
  // собственный плавающий превью.
  isDragSource: boolean
  onDragStart: (gesture: DragGestureStart) => void
}

const DESKTOP_HANDLE_WIDTH = 10
const MOBILE_HANDLE_WIDTH = 22
// Для move-drag больше не нужна отдельная верхняя полоска для захвата —
// press-and-hold В ЛЮБОМ МЕСТЕ на теле блока (вне боковых resize-хендлов)
// такой длительности запускает его; всё, что короче, отпущенное с движением
// менее TAP_MOVE_THRESHOLD_PX, — это обычный тап, который вместо этого
// открывает overlay с деталями. Указатель, сдвинувшийся дальше порога до
// срабатывания hold, — ни то, ни другое: это читается как начало жеста
// скролла (сетка шахматки нативно панится под тачем), поэтому ожидающее
// нажатие сбрасывается без открытия чего-либо и без старта drag.
const LONG_PRESS_MS = 100
const TAP_MOVE_THRESHOLD_PX = 8

export function BookingBlock({
  block,
  unitId,
  cellWidth,
  neighborBefore,
  neighborAfter,
  isDragSource,
  onDragStart,
}: BookingBlockProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')
  const [opened, setOpened] = useState(false)
  // awaiting_payment отражает собственный гейт canEdit в BookingDetailsPopover
  // — backend жёстко блокирует изменение брони, находящейся в процессе уже
  // запущенного платежа, поэтому здесь resize/move в принципе не смог бы
  // ничего успешно сохранить.
  const canDrag = block.status !== 'completed' && block.status !== 'canceled' && block.status !== 'awaiting_payment'

  const arrivalOffset = block.arrivalCutoff ? cellWidth / 2 : 0
  const departureOffset = block.departureCutoff ? cellWidth / 2 : 0
  const left = block.startIndex * cellWidth + arrivalOffset
  const width = (block.endIndex - block.startIndex + 1) * cellWidth + departureOffset - arrivalOffset

  // Боковые хендлы вместе никогда не должны занимать больше половины блока
  // (каждый ограничен четвертью ширины, минимум 6px) — иначе толстый
  // мобильный хендл на коротких бронях в 1-2 дня поглотил бы весь блок, не
  // оставив места для захвата верхней (move) полоски вообще.
  const rawHandleWidth = isMobile ? MOBILE_HANDLE_WIDTH : DESKTOP_HANDLE_WIDTH
  const handleWidth = Math.min(rawHandleWidth, Math.max(Math.floor(width / 4), 6))

  // Читает собственный rect блока через DOM-запрос по data-booking-block
  // вместо ref — чтение ref здесь (даже такое, которое достижимо только через
  // этот обработчик, никогда не во время самого рендера) триггерит
  // react-hooks/refs, потому что замыкание, созданное во время рендера,
  // которое МОЖЕТ прочитать ref.current, статически неотличимо от такого,
  // которое делает это во время рендера.
  const beginDrag = (kind: 'resize' | 'move', edge: 'start' | 'end' | undefined, targetEl: HTMLElement, clientX: number, clientY: number) => {
    const blockEl = targetEl.closest<HTMLElement>('[data-booking-block]')
    const originRect = blockEl?.getBoundingClientRect()
    if (!originRect) return
    onDragStart({
      kind,
      edge,
      block,
      unitId,
      neighborBefore,
      neighborAfter,
      originRect,
      startClientX: clientX,
      startClientY: clientY,
      cellWidth,
    })
  }

  // Resize-хендлы (боковые полоски ниже) остаются мгновенно захватываемыми,
  // без задержки hold — это уже маленькая, осознанная цель для попадания, в
  // отличие от жеста move ниже, который теперь живёт на всём теле блока.
  const startResizeDrag = (edge: 'start' | 'end') => (event: React.PointerEvent) => {
    event.stopPropagation()
    // Подстраховка вдобавок к userSelect: none на самом блоке — без этого
    // mousedown-drag всё ещё может запустить нативное выделение текста (или
    // drag изображения/элемента) в некоторых браузерах ещё до того, как
    // CSS-свойство вообще будет учтено.
    event.preventDefault()
    // Без capture отпускание кнопки/пальца вне этого элемента (или вообще вне
    // окна) может оставить document-level слушатель pointerup у drag ждущим
    // вечно — capture гарантирует, что pointerup/pointercancel для этого
    // pointerId продолжат срабатывать (и всплывать до document, где слушает
    // useChessboardDrag) независимо от того, где произошло отпускание. Это
    // best-effort: некоторые браузеры/ситуации его отклоняют (например, нет
    // живого OS-level нажатия указателя за этим pointerId), а document-level
    // слушатели ниже в любом случае остаются настоящим механизмом — потеря
    // capture означает лишь потерю дополнительной страховки на случай
    // отпускания вне окна, а не потерю самого drag.
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // игнорируем — см. комментарий выше
    }
    beginDrag('resize', edge, event.currentTarget as HTMLElement, event.clientX, event.clientY)
  }

  // Long-press-to-move / tap-to-open. Отслеживается через document-level
  // слушатели (как и сам жест useChessboardDrag, когда drag уже реально
  // идёт), а не через React'овские onPointerMove/Up на этом элементе —
  // быстрый свайп может унести указатель чисто за пределы блока до того, как
  // сработает следующее move-событие, и как только это происходит (без
  // setPointerCapture, который намеренно ещё не установлен на фазе
  // ожидания/нерешённости) ЭТОТ элемент вообще перестаёт получать
  // pointer-события, поскольку они хит-тестятся к тому, что сейчас под
  // указателем. Слушатель на document продолжает их получать в любом
  // случае, поэтому ожидающее нажатие всё равно корректно отменяется.
  const pressRef = useRef<{ pointerId: number; cancel: () => void } | null>(null)

  useEffect(() => () => pressRef.current?.cancel(), [])

  // Намеренно НЕ вызывает preventDefault/stopPropagation здесь (в отличие
  // от startResizeDrag выше) — весь смысл в том, чтобы дать нативному жесту
  // touch-scroll браузера конкурировать с таймером hold. Если указатель
  // сдвигается дальше TAP_MOVE_THRESHOLD_PX до срабатывания таймера,
  // move-слушатель ниже отменяет ожидающее нажатие и уходит с дороги, так
  // что обычный swipe-to-scroll, начавшийся поверх брони, всё ещё скроллит
  // сетку.
  const handlePointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (pressRef.current) return
    const pointerId = event.pointerId
    const startX = event.clientX
    const startY = event.clientY
    const targetEl = event.currentTarget as HTMLElement
    let timer: ReturnType<typeof setTimeout> | null = null

    const removeListeners = () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onCancel)
    }
    const cancel = () => {
      if (timer != null) clearTimeout(timer)
      removeListeners()
      pressRef.current = null
    }

    function onMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId) return
      if (
        Math.abs(moveEvent.clientX - startX) > TAP_MOVE_THRESHOLD_PX ||
        Math.abs(moveEvent.clientY - startY) > TAP_MOVE_THRESHOLD_PX
      ) {
        cancel()
      }
    }
    function onUp(upEvent: PointerEvent) {
      if (upEvent.pointerId !== pointerId) return
      cancel()
      setOpened((v) => !v)
    }
    function onCancel(cancelEvent: PointerEvent) {
      if (cancelEvent.pointerId !== pointerId) return
      cancel()
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onCancel)

    if (canDrag) {
      timer = setTimeout(() => {
        removeListeners()
        pressRef.current = null
        try {
          targetEl.setPointerCapture(pointerId)
        } catch {
          // игнорируем — см. собственный комментарий startResizeDrag об этом
        }
        beginDrag('move', undefined, targetEl, startX, startY)
      }, LONG_PRESS_MS)
    }

    pressRef.current = { pointerId, cancel }
  }

  // paid_amount (ручной) и service_fee_paid_amount теперь отдельные поля
  // backend'а (разные деньги — собственные владельца vs сервисная комиссия
  // платформы), но в этой компактной ячейке есть место только для одного
  // соотношения paid/total, поэтому они суммируются здесь исключительно ради
  // этого быстрого отображения.
  const paidAmount = (block.paidAmount ?? 0) + (block.serviceFeePaidAmount ?? 0)
  const fullyPaid = block.totalPrice != null && paidAmount >= block.totalPrice
  const symbol = currencySymbol(block.currency)
  const priceText =
    block.totalPrice == null
      ? null
      : fullyPaid
        ? `${formatNumber(block.totalPrice)}${symbol ? ` ${symbol}` : ''}`
        : `${formatNumber(paidAmount)}/${formatNumber(block.totalPrice)}${symbol ? ` ${symbol}` : ''}`

  return (
    <BookingDetailsOverlay
      bookingId={block.bookingId}
      opened={opened}
      onOpenedChange={setOpened}
      target={
        <Box
          data-booking-block
          onPointerDown={handlePointerDown}
          style={{
            position: 'absolute',
            top: 3,
            bottom: 3,
            left,
            width,
            backgroundColor: getBookingStatusBackground(getBookingStatusColorName(block.status, block.amountDue)),
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            padding: `0 ${canDrag ? handleWidth + 2 : 8}px`,
            cursor: canDrag ? 'grab' : 'pointer',
            pointerEvents: isDragSource ? 'none' : 'auto',
            opacity: isDragSource ? 0 : 1,
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
            // Без этого удержание мыши нажатой в любом месте блока (особенно
            // на тексте имени гостя) запускает нативное выделение текста
            // вместо/наряду с нашим собственным pointer-drag — наследуется
            // хендлами и дочерними Text с именем гостя/ценой ниже.
            userSelect: 'none',
            WebkitUserSelect: 'none',
            // Подтверждено на реальном устройстве: setPointerCapture
            // (вызывается по срабатыванию таймера hold) НЕ отбирает обратно
            // touch-жест, который браузер уже закрепил за нативным скроллом —
            // это решение принимается на уровне compositor'а ещё до того, как
            // вообще запускается наш JS, как только палец хоть немного
            // сдвигается, пока touch-action разрешает панорамирование. 'none'
            // полностью выводит этот элемент из нативного распознавания
            // жестов с самого первого касания, так что наша собственная
            // логика pointerdown/move/timer (handlePointerDown ниже) —
            // единственный авторитет в вопросе hold-vs-tap — компромисс
            // (стандартный для мобильных drag-целей) в том, что swipe-скролл
            // больше не может НАЧАТЬСЯ поверх перетаскиваемой брони; он всё
            // ещё работает, если начинается с пустой ячейки или шапки/строки.
            // Оставлено значением по умолчанию везде, где бронь всё равно не
            // может перетаскиваться (там таймер никогда не запускается — см.
            // handlePointerDown), поэтому там всё продолжает вести себя как
            // обычная скроллируемая цель для тапа.
            touchAction: canDrag ? 'none' : undefined,
          }}
        >
          {canDrag && (
            <Box
              onPointerDown={startResizeDrag('start')}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: handleWidth,
                cursor: 'ew-resize',
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Box
                style={{
                  width: 3,
                  height: '55%',
                  borderRadius: 2,
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  pointerEvents: 'none',
                }}
              />
            </Box>
          )}
          <Text size="xs" fw={500} truncate style={{ flex: '1 1 auto', minWidth: 0 }}>
            {block.guestName || t('bookings.details.noGuest')}
          </Text>
          {priceText && (
            <Text size="xs" fw={600} c={fullyPaid ? 'green' : undefined} style={{ flexShrink: 0, marginLeft: 4 }}>
              {priceText}
            </Text>
          )}
          {block.guestsNeedReconciliation && (
            <Box
              // Отражает оранжевый текст "Гости не сверены" в
              // BookingDetailsPopover — маленькая отметка по центру нижнего
              // края, чтобы несверенные брони были заметны прямо на
              // шахматке, без открытия попапа.
              style={{
                position: 'absolute',
                bottom: 1,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: 'var(--mantine-color-orange-6)',
                boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.25)',
                pointerEvents: 'none',
              }}
            />
          )}
          {canDrag && (
            <Box
              onPointerDown={startResizeDrag('end')}
              style={{
                position: 'absolute',
                right: 0,
                top: 0,
                bottom: 0,
                width: handleWidth,
                cursor: 'ew-resize',
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Box
                style={{
                  width: 3,
                  height: '55%',
                  borderRadius: 2,
                  backgroundColor: 'rgba(0, 0, 0, 0.35)',
                  pointerEvents: 'none',
                }}
              />
            </Box>
          )}
        </Box>
      }
    />
  )
}
