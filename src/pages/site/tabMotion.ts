import { useLayoutEffect, useRef, type RefObject } from 'react'

/* ── A change of tab, as movement ─────────────────────────────────
 *
 * The pill glides to the tab that was picked. What the tab shows does not
 * move: it dissolves into the next where it stands (LandingApple.css).
 * With reduced motion both change at once.
 */

const PILL_MS = 420
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

function moves() {
  return typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Glides the pill, which is the picked button's `::before`, from the last one. */
export function useGlidingPill(row: RefObject<HTMLElement | null>, active: string) {
  const last = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"]') ?? null
    const from = last.current
    last.current = on
    if (!on || !from || from === on || !from.isConnected || !on.animate || !moves()) return
    on.animate(
      [
        { left: `${from.offsetLeft - on.offsetLeft}px`, width: `${from.offsetWidth}px` },
        { left: '0px', width: `${on.offsetWidth}px` },
      ],
      { duration: PILL_MS, easing: EASE, pseudoElement: '::before' },
    )
  }, [row, active])
}
