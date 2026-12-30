import { useEffect, useState, type RefObject } from 'react'

export function reducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export type StageTime = {
  paused: boolean
  setPaused: (paused: boolean) => void
  /** Enough of the stage is on screen. */
  seen: boolean
  /** Its time starts when it is first seen: one that starts paused, Chrome ends at once. */
  begun: boolean
}

/** A stage's clock: it runs only while the stage is there to be seen. */
export function useStageTime(stage: RefObject<Element | null>): StageTime {
  const [paused, setPaused] = useState(false)
  const [seen, setSeen] = useState(false)
  const [begun, setBegun] = useState(false)
  useEffect(() => {
    if (!stage.current || reducedMotion() || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => {
      setSeen(e.isIntersecting)
      if (e.isIntersecting) setBegun(true)
    }, { threshold: 0.6 })
    io.observe(stage.current)
    return () => io.disconnect()
  }, [stage])
  return { paused, setPaused, seen, begun }
}
