import { createPortal } from 'react-dom'
import type { MonthNavHoldState } from './useChessboardDrag'

const SIZE = 32
const STROKE = 3
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface MonthNavHoldRingProps {
  hold: MonthNavHoldState
}

// Portal + fixed positioning (viewport coordinates, anchored to the
// chevron's own rect) rather than rendering inline next to the button —
// keeps it independent of whatever stacking context the chevron sits in,
// and lets it sit at a z-index above the floating drag preview (150) so a
// booking dragged over the chevron never covers its own progress ring.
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
        // The underlying progress value only updates once per drag tick
        // (TICK_INTERVAL_MS) — this interpolates between those steps so the
        // fill reads as continuous motion instead of visibly jumping.
        style={{ transition: 'stroke-dashoffset 60ms linear' }}
      />
    </svg>,
    document.body,
  )
}
