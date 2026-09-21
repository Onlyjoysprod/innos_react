import { createPortal } from 'react-dom'
import type { MonthNavHoldState } from './useChessboardDrag'

const SIZE = 32
const STROKE = 3
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface MonthNavHoldRingProps {
  hold: MonthNavHoldState
}

// Portal + фиксированное позиционирование (координаты viewport, привязка
// к rect самого шеврона), а не рендер инлайн рядом с кнопкой — это не
// зависит от того, в каком stacking context находится шеврон, и позволяет
// разместить кольцо на z-index выше плавающего превью перетаскивания (150),
// чтобы бронирование, перетаскиваемое над шевроном, никогда не перекрывало
// собственное кольцо прогресса.
export function MonthNavHoldRing({ hold }: MonthNavHoldRingProps) {
  const { rect, progress } = hold
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2

  return createPortal(
    <svg
      width={SIZE}
      height={SIZE}
      style={{
        position: 'fixed',
        left: centerX - SIZE / 2,
        top: centerY - SIZE / 2,
        zIndex: 160,
        pointerEvents: 'none',
        transform: 'rotate(-90deg)',
      }}
    >
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        stroke="var(--mantine-color-default-border)"
        strokeWidth={STROKE}
      />
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        stroke="var(--mantine-color-blue-6)"
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
        // Базовое значение progress обновляется только раз за тик
        // перетаскивания (TICK_INTERVAL_MS) — это интерполирует между
        // этими шагами, чтобы заполнение воспринималось как непрерывное
        // движение, а не заметные скачки.
        style={{ transition: 'stroke-dashoffset 60ms linear' }}
      />
    </svg>,
    document.body,
  )
}
