import { useCallback, useState } from 'react'
import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'
import { addDays, daysBetween } from '../../shared/utils/date'
import type { ChessboardDragState, DragGestureStart } from './chessboardDragTypes'

// How close to the scroll container's edge the pointer has to sit to
// auto-scroll it (revealing more of the CURRENT month — this no longer
// switches months, see MonthNavHoldRing/checkMonthNavHold below for that).
const EDGE_MARGIN_PX = 24
const EDGE_SCROLL_STEP_PX = 8
const TICK_INTERVAL_MS = 50
// How long the pointer has to sit on a month-nav chevron, while a drag is
// active, before it fires — "hold to confirm" (à la "hold X to skip"),
// deliberately separate from the accidental edge-of-screen skimming that
// auto-scroll-triggered flipping used to cause.
const MONTH_HOLD_DURATION_MS = 500
// A pointer that briefly leaves the chevron (jitter, an imprecise finger on
// touch) and returns within this window doesn't lose progress — only a
// genuinely sustained move-away resets the ring.
const REHOVER_GRACE_MS = 150

export interface PendingBookingMove {
  bookingId: number
  datesOverride: [string, string]
  unitOverride: { unitId: number; unitName: string } | null
}

// Rendered as a filling ring over whichever chevron is currently being held
// — direction/rect say which button and where to anchor it, progress is
// 0..1 for the fill fraction.
export interface MonthNavHoldState {
  direction: 1 | -1
  progress: number
  rect: DOMRect
}

interface UseChessboardDragOptions {
  onNavigateMonth: (direction: 1 | -1) => void
  resolveUnitName: (unitId: number) => string
  // Best-effort local overlap check against already-loaded occupancy data
  // (the currently visible month, whichever unit) — lets a drag that's
  // already known to collide skip the confirmation modal and just revert,
  // instead of opening it only for the backend to reject it a moment later.
  // Returns true when there's no data to check against (e.g. the drop
  // landed outside the currently-fetched date range after an auto month
  // switch) — that's "can't tell, let the backend decide", not "known safe".
  // requestedEarlyCheckin/requestedLateCheckout are the DRAGGED booking's own
  // flags (not the target range's) — is_early_checkin_allowed/
  // is_late_checkout_allowed re-validate them on every save regardless of
  // what actually changed, so a move/resize needs to predict that too, not
  // just plain night-overlap.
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
    // A same-day touch against neighborBefore's own checkout is normally
    // fine (an ordinary turnover) UNLESS one of two backend rules kicks in:
    // neighborBefore itself has an approved late checkout (departureCutoff
    // false — it genuinely still holds the room that whole day), OR this
    // block itself has an approved early check-in — is_early_checkin_allowed
    // rejects ANY other booking's checkout landing on its check-in,
    // regardless of that other booking's own flags. Either one alone is
    // enough to push the earliest allowed check-in a day later.
    const earliestCheckIn =
      !neighborBefore.departureCutoff || block.requestedEarlyCheckin
        ? addDays(neighborBefore.checkOut, 1)
        : neighborBefore.checkOut
    const minDelta = Math.min(daysBetween(block.checkIn, earliestCheckIn), 0)
    return Math.max(rawDelta, minDelta)
  }
  if (rawDelta <= 0 || !neighborAfter) return rawDelta
  // Mirrors the start-edge case above: neighborAfter's own approved early
  // check-in (arrivalCutoff false) OR this block's own approved late
  // checkout (is_late_checkout_allowed, unconditional on neighborAfter's
  // flags) each independently rule out touching neighborAfter's check-in day.
  const latestCheckOut =
    !neighborAfter.arrivalCutoff || block.requestedLateCheckout
      ? addDays(neighborAfter.checkIn, -1)
      : neighborAfter.checkIn
  const maxDelta = Math.max(daysBetween(block.checkOut, latestCheckOut), 0)
  return Math.min(rawDelta, maxDelta)
}

// Row heights aren't uniform (group-header rows break up the item rows), so
// which unit the pointer is over has to be read from real DOM rects
// (data-row-key, stamped by ChessboardGrid) rather than a fixed row index/step.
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

// Reads which calendar date is actually rendered under a given screen x
// position (data-column-key, stamped on the header cells by ChessboardGrid)
// — the date math below is built entirely on this rather than on
// accumulated pixel deltas, specifically because a delta tracked relative to
// a fixed reference point (e.g. the month-nav chevron, used to trigger a
// switch) stops meaning anything once the columns underneath have been
// replaced by a completely different month: the chevron isn't positioned
// over any date column at all, so "N pixels from the chevron" doesn't
// correspond to "N days from wherever you started" once you're back over
// the grid. Reading the real rendered date directly is immune to that by
// construction, and as a bonus no longer needs any scroll-position
// compensation either — getBoundingClientRect() already reflects whatever's
// currently scrolled into view.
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

// Owns the whole chessboard booking-drag lifecycle (resize an edge, or
// top-drag the whole booking to new dates/a new unit) at the
// DashboardChessboard level rather than inside the individual BookingBlock
// — dragging can cross a month boundary (via the hold-on-chevron gesture,
// which auto-flips the visible month), which refetches occupancy and can
// un-render the very BookingBlock instance that started the gesture.
// Keeping the live state here means it survives that regardless of which
// row/month is currently on screen.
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
      // Set the moment the pointer leaves the chevron while a hold is in
      // progress — null while genuinely hovering (or idle). Used to grant a
      // short grace window before actually resetting the ring, so a brief
      // jitter off the button doesn't discard progress.
      let hoverLostAt: number | null = null
      // Direction that already fired a switch during the CURRENT hover
      // session — blocks the ring from immediately restarting and
      // auto-repeating every MONTH_HOLD_DURATION_MS while still hovering.
      // Cleared only once the pointer genuinely leaves (past the grace
      // window) and comes back, which is what re-arms a new hold.
      let consumedDirection: 1 | -1 | null = null
      // The date column actually under the pointer at gesture start — the
      // fixed reference every later delta is measured against, in real
      // calendar days (see resolveTargetColumn above for why this replaced
      // pixel-delta tracking).
      const startColumn = resolveTargetColumn(startClientX)
      // Whatever the last successfully resolved column-based delta was —
      // reused verbatim while the pointer is outside all date columns
      // (over the sticky row-label strip, the chevrons, off the grid
      // entirely) so the pending target doesn't jump around meaninglessly;
      // the user is expected to come back over the grid before releasing.
      let lastValidDeltaDays = 0
      // Same idea, for the resize branch's own FIXED-edge lookup below:
      // whatever the fixed column's live left+offset last resolved to,
      // reused verbatim on a tick where the query comes up empty (e.g. the
      // fixed date is genuinely outside the rendered month) instead of
      // falling back to the gesture-start originRect snapshot — that frozen
      // snapshot stops matching the live column the instant the grid scrolls
      // mid-drag (edge auto-scroll during the resize itself, or a touch
      // scroll), so a fixedCol lookup that comes up empty for one tick right
      // after some scrolling has already happened would otherwise make the
      // fixed edge visibly snap back to its pre-scroll position for that
      // tick — a real, reported "opposite edge shrinks for a moment" glitch.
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

          // The FIXED edge (the one NOT being dragged) is re-resolved from the
          // live rendered date column on every tick, not the gesture-start
          // originRect snapshot — originRect.left is a one-time viewport-
          // coordinate capture, so once the grid scrolls horizontally mid-drag
          // (the edge auto-scroll below, or a touch scroll gesture on mobile)
          // that frozen pixel no longer lines up with the same calendar date
          // and the fixed edge visibly drifts along with the scroll instead of
          // staying pinned to its actual check-in/check-out day. originRect.width
          // itself needs no such fix — an element's width is unaffected by an
          // ancestor's scroll, only its position is. Mirrors the exact offset
          // formula BookingBlock.tsx uses for its own static left/width so the
          // preview and the settled block always land on the same pixel.
          //
          // The two false-cutoff cases are NOT symmetric, despite looking
          // like mirror images of each other. An approved early check-in
          // (arrivalCutoff false) never moves which column is check-in's own
          // — occupied-day data still starts THAT day regardless, only the
          // half-cut is suppressed — so offset 0 from that column's left
          // edge is always right. An approved LATE checkout (departureCutoff
          // false) is different: get_occupancy_by_unit then marks check_out
          // itself as occupied, so the run's last day (endIndex) IS
          // check_out — fixedCol here resolves to that same day's column,
          // and the block's true right edge sits at its RIGHT boundary, not
          // its left. Reusing offset 0 here (mirroring the arrival side)
          // anchored the fixed edge a full cellWidth too far left — visible
          // as the whole booking appearing to shift left when resizing the
          // opposite (check-in) edge of an early-checkin+late-checkout
          // booking specifically. (A checkout truncated by the month
          // boundary instead of an approved late checkout also has
          // departureCutoff false, but block.checkOut then isn't in dayKeys
          // at all — fixedCol comes up null and the fallback below handles
          // it, so this cellWidth branch only ever fires for the genuine
          // late-checkout case.)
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
        // Unclamped even within the origin unit — same as a cross-unit
        // move, isRangeAvailable at drop is the sole guard. Clamping here
        // used to stop the drag dead at the first same-row neighbor,
        // forcing a detour through another row to move a booking past one
        // (visually "crashing into" it) even when the actual destination,
        // beyond that neighbor, was perfectly free.
        const deltaDays = rawDeltaDays

        // The visual preview's left edge is snapped to the actual DOM column
        // for the date this delta resolves to — the exact same source of
        // truth daysBetween()/deltaDays itself reads from — so what's shown
        // during the hold can never disagree with what finishDrag() computes
        // on release (previously a raw-pixel offset from originRect.left,
        // captured once at gesture start: after any scroll happened mid-drag
        // that reference point no longer corresponded to the same on-screen
        // date, so the preview could sit up to a day off from the column the
        // pointer had actually resolved to — a real, reported bug, not just
        // cosmetic, since it's the rendered position the user judges the
        // drop against). Falls back to raw 1:1 tracking only when the
        // resolved date isn't currently rendered at all (off-grid/scrolled
        // out of the visible month) — same "can't tell, keep last visual"
        // spirit as lastValidDeltaDays above.
        //
        // Snapping to the column's bare left edge (an earlier version of this
        // fix) overcorrected: every block's rendered edges are offset HALF a
        // cell into the check-in/check-out day rather than sitting on the
        // cell boundary itself — that's what leaves room for a same-day
        // turnover's block on the other half (see BookingBlock.tsx, which
        // computes its own `left` the same way: startIndex*cellWidth +
        // arrivalOffset). Only an approved early check-in claims the FULL
        // check-in cell (arrivalCutoff is false exactly then) — that
        // half/full split is a property of THIS booking, unaffected by
        // dragging it to new dates, so block.arrivalCutoff (already computed
        // by groupBookingBlocks for the block being dragged) is reused as-is
        // rather than re-derived here.
        //
        // Only actually snaps while the pointer is somewhere over the grid at
        // all (container bounds, not just "over a date column" — the sticky
        // row-label strip counts too, same as lastValidDeltaDays' own "stay
        // put" logic above). Once the pointer leaves the grid outright — e.g.
        // dragging toward empty page to cancel the move — snapping to a
        // frozen last-known column would leave the preview stuck in place
        // while the cursor keeps moving, which reads as broken; raw 1:1
        // tracking there instead keeps it visibly glued to the cursor,
        // matching finishDrag's own "released outside the grid = cancel"
        // handling (nothing about the frozen date matters once it's outside).
        const isOverGrid = container != null && rectContainsPoint(container.getBoundingClientRect(), clientX, clientY)
        const previewCheckIn = addDays(block.checkIn, deltaDays)
        const previewCol = isOverGrid
          ? document.querySelector<HTMLElement>(`[data-column-key="${previewCheckIn}"]`)
          : null
        const arrivalOffsetPx = block.arrivalCutoff ? cellWidth / 2 : 0
        const leftPx = previewCol
          ? previewCol.getBoundingClientRect().left + arrivalOffsetPx
          : originRect.left + (clientX - startClientX)
        // Vertical position still snaps to the hovered row's center once
        // over a real row — falls back to raw 1:1 tracking between rows/over
        // the sticky header/outside the grid entirely.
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

      // Plain reveal-more-of-this-month scrolling — no month change, and no
      // extra bookkeeping needed for the date math either now: the next
      // resolveTargetColumn call just reads whatever's actually on screen
      // after the scroll. Returns whether it actually scrolled, so the
      // caller only needs to recompute the drag preview when something moved.
      const runEdgeScroll = (clientX: number, clientY: number): boolean => {
        if (!container) return false
        const rect = container.getBoundingClientRect()
        // Checking clientX against the container's left/right alone isn't
        // enough — on mobile the month-nav chevrons sit directly above the
        // grid and can land within EDGE_MARGIN_PX of its left edge
        // horizontally despite being a separate row entirely. Requiring the
        // pointer to also be within the container's own vertical bounds is
        // what keeps hovering the chevron from also triggering a scroll.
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

      // Deliberate "hold to confirm" month switch — the pointer has to sit
      // on the chevron itself (not just anywhere near the screen edge) for
      // MONTH_HOLD_DURATION_MS. Losing the chevron only resets progress
      // after REHOVER_GRACE_MS of being away (a quick jitter off the button
      // and back doesn't cost anything); a sustained move-away resets it.
      // Firing a switch does NOT restart the ring on its own — continuing to
      // hover afterwards keeps it empty/idle rather than auto-repeating
      // every MONTH_HOLD_DURATION_MS, which felt like months flying by
      // uncontrollably. Triggering again requires actually leaving the
      // chevron (past the grace window) and coming back. The switch itself
      // needs no date-math bookkeeping — it just swaps which columns are
      // rendered, and resolveTargetColumn picks that up on its own.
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
            // else: still within the grace window — leave everything as is,
            // including the ring's last displayed progress.
          }
          return
        }

        hoverLostAt = null
        // Already fired for this exact hover session — stay idle (no ring)
        // until the pointer actually leaves and this gets cleared above.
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

      // A stationary hold (edge auto-scroll, or the month-nav chevron) has
      // to keep progressing without any further pointermove — a plain
      // pointermove listener alone would never fire again once the pointer
      // stops moving.
      const tick = () => {
        const scrolled = runEdgeScroll(lastClientX, lastClientY)
        // Hold-to-flip-month is a move-only gesture — a resize drag has no
        // reason for the pointer to be anywhere near the chevrons, but on a
        // cramped mobile viewport it can end up there anyway while chasing
        // the edge-auto-scroll zone above, and accidentally flipping the
        // month mid-resize would be far more disruptive than mid-move (a
        // move already tracks unit/date by real column lookup regardless of
        // which month is showing; a resize's neighbor-clamping is computed
        // against the ORIGINAL month's occupancy data, which a month switch
        // would invalidate out from under it).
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

        // A pointerup always synthesizes a "click" on whatever element is
        // under the cursor at that moment — this pointerdown's own
        // stopPropagation doesn't touch that separate, later event at all.
        // Without this, that click reaches whatever's under the cursor at
        // release: this same block's own onClick, a completely different
        // booking's, or an empty cell's — swallowing one click in the
        // capture phase, so it can't reach ANY handler, is the standard fix.
        const suppressNextClick = (clickEvent: MouseEvent) => {
          clickEvent.stopPropagation()
          clickEvent.preventDefault()
        }
        document.addEventListener('click', suppressNextClick, { capture: true, once: true })
        // The synthetic click isn't guaranteed to actually fire (pointer
        // capture edge cases, some touch paths) — when it doesn't, the
        // `once: true` listener above never gets removed and instead
        // swallows the FIRST unrelated click that comes later, e.g. the
        // confirmation modal's own "Сохранить"/"Отмена" button, forcing the
        // user to click twice. The real synthetic click (when it does fire)
        // is dispatched synchronously right after pointerup, well before
        // this task-queue callback runs, so this is a pure safety net.
        setTimeout(() => document.removeEventListener('click', suppressNextClick, { capture: true }), 0)

        // Releasing outside the chessboard grid entirely (e.g. dragging a
        // booking off the table and letting go over the rest of the page)
        // must behave exactly like dropping over an invalid cell — revert in
        // place — not open the confirmation modal using whatever stale
        // row/column was last resolved while still over the grid. Only for
        // kind: 'move' though — a mobile viewport is cramped enough that
        // chasing the edge-auto-scroll zone on a RESIZE drag easily pushes a
        // finger past the container's own bounds (there's no separate row to
        // "fall into" the way a move has, so there's nothing to revert to
        // being outside of). computeState already degrades gracefully there
        // via lastValidDeltaDays, so finalState's delta is exactly what
        // should be committed regardless of where the pointer ended up.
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
          // Held (not cleared) — the visual preview stays in place while the
          // confirmation modal is open, cleared only via closeConfirm(). See
          // the bug this fixes: previously drag state reset on pointerup,
          // so the block visibly snapped back the instant the modal opened.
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

      // pointercancel (touch interrupted by a system gesture, browser tab
      // switch mid-drag, etc.) ends the gesture the same way pointerup does
      // — otherwise these listeners can outlive the actual mouse/touch
      // press, and the NEXT unrelated pointer activity gets misread as a
      // continuation of this drag. Combined with setPointerCapture on the
      // handle itself (BookingBlock.tsx), pointerup/pointercancel are
      // guaranteed to fire even if the release happens off the element or
      // outside the window.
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
