import { useEffect, type RefObject } from 'react'

/**
 * On the landing page the header's cat starts out big, on a pillow that lies
 * on the lower edge of the hero (CatPillow.tsx). It sits there while the page
 * scrolls up. When its ears touch the header it jumps into its place beside
 * the wordmark; scrolled back, it jumps down onto the pillow. On a phone there
 * is no room beside the words, and it sits in the header throughout.
 *
 * It is one cat all the way: the header keeps its place (`slot`), and the cat
 * in it is moved and scaled from there. It is never resized, which would clear
 * its drawing for a frame. While it sits, the scroll itself moves it where the
 * browser can do that: a script is a frame late, and the cat would tremble.
 */

const BIG = 240
/** With less room than this beside the words, it stays in the header. */
const LEAST = 120
/** The cat's feet stand this far up its square drawing. */
const FEET = 0.13
/** How far above the hero's edge the pillow holds its feet, for its size. */
const PILLOW = 0.146
/** Between the cat's square, which has air of its own, and the words. */
const GAP = 10
/** The tips of its ears are this far down its square drawing. */
const EARS = 0.09
/** The jump goes at the speed of the scroll: this many px of it make one. */
const REACH = 150
/** But no quicker than the eye, in ms, and it never hangs in the air when the scroll stops. */
const QUICKEST = 160
const SLOWEST = 500
/** Scrolled back this far, in px, it jumps down: not at every tremble of a finger. */
const BACK = 16

const clamp = (v: number) => Math.min(1, Math.max(0, v))

type Spot = { x: number; y: number; size: number }

/** From the top of the cat's square to what it sits on. */
const standing = (size: number) => size * (1 - FEET)

/** How far the page has scrolled when its ears touch the header's lower edge. */
export const earsTouch = (rest: Spot, header: number) => rest.y + rest.size * EARS - header

/**
 * Where the cat is, from its place in the header: `t` is how much of the jump
 * is done, 0 on the pillow, which the page has carried up by `y`, and 1 home.
 * It leaves fast and slows as it rises, and going back it falls.
 */
export function catAt(y: number, t: number, rest: Spot, slot: Spot) {
  const rise = 1 - (1 - t) ** 2
  const e = t * t * (3 - 2 * t)
  // A page that leapt far has taken the pillow with it: come from just above.
  const seat = Math.max(rest.y - y, -rest.size)
  return {
    x: (rest.x - slot.x) * (1 - e),
    y: (seat - slot.y) * (1 - rise),
    scale: (rest.size + (slot.size - rest.size) * e) / rest.size,
  }
}

const transformAt = (y: number, t: number, rest: Spot, slot: Spot) => {
  const at = catAt(y, t, rest, slot)
  return `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) scale(${at.scale.toFixed(4)})`
}

/** How much of the jump one frame of `dt` ms makes, the page having moved by `dy` in it. */
export const jumped = (dy: number, dt: number) => Math.min(dt / QUICKEST, Math.max(dt / SLOWEST, Math.abs(dy) / REACH))

const resize = (el: HTMLElement, size: string) => {
  el.style.width = el.style.height = size
}

/** The left edge of the words themselves, not of the box they are centred in. */
function wordsLeft(hero: HTMLElement) {
  const lefts = [...hero.querySelectorAll('.landing-hero-sub, .lp-hero-cta')].map((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return Math.min(...[...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.left))
  })
  return Math.min(...lefts)
}

export function useHeroCat(slot: RefObject<HTMLElement | null>, cat: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const place = slot.current
    const el = cat.current
    const hero = document.querySelector<HTMLElement>('.lp-hero')
    if (!on || !place || !el || !hero || typeof window.matchMedia !== 'function') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // A test DOM lays nothing out.
    if (typeof Range.prototype.getClientRects !== 'function') return
    // Without a range the path would stretch over the whole page.
    const Timeline = 'rangeEnd' in Animation.prototype && (window as { ScrollTimeline?: new (o: { source: Element }) => AnimationTimeline }).ScrollTimeline
    let rest: Spot = { x: 0, y: 0, size: BIG }
    let home: Spot = { x: 0, y: 0, size: 30 }
    let path: Animation | null = null
    let drawn = ''
    let frame = 0
    let touch = 0
    let t = 0
    let up = false
    let last = 0
    let lastY = 0

    /** In the header, as on every other page. */
    const stay = () => {
      cancelAnimationFrame(frame)
      frame = 0
      path?.cancel()
      path = null
      drawn = ''
      hero.removeAttribute('data-cat')
      el.style.transform = ''
      resize(el, '100%')
    }
    const draw = () => {
      el.style.transform = transformAt(window.scrollY, t, rest, home)
    }
    /** On the pillow the scroll carries it; in the air and at home this does. */
    const hold = () => {
      draw()
      if (t === 0) path?.play()
      else path?.cancel()
    }
    const step = (now: number) => {
      // The first frame of a jump has no time behind it yet.
      const dt = last ? Math.min(50, now - last) : 0
      const by = jumped(window.scrollY - lastY, dt)
      last = now
      lastY = window.scrollY
      t = clamp(up ? t + by : t - by)
      hold()
      frame = t === (up ? 1 : 0) ? 0 : requestAnimationFrame(step)
    }
    const scroll = () => {
      if (!drawn) return
      const next = window.scrollY >= touch - (up ? BACK : 0)
      if (next !== up) {
        up = next
        hero.dataset.cat = up ? 'away' : 'here'
        if (!frame) {
          last = 0
          lastY = window.scrollY
          frame = requestAnimationFrame(step)
        }
      } else if (!frame && t === 0 && !path) draw()
    }
    const measure = () => {
      const s = place.getBoundingClientRect()
      const free = wordsLeft(hero) - GAP - s.left
      if (free < LEAST) return stay()
      const size = Math.min(BIG, free)
      const box = hero.getBoundingClientRect()
      const bottom = box.bottom + window.scrollY
      home = { x: s.left, y: s.top, size: s.width }
      rest = { x: s.left + free - size, y: bottom - size * PILLOW - standing(size), size }
      const now = JSON.stringify([rest, home])
      if (now === drawn) return
      const first = !drawn
      drawn = now
      touch = earsTouch(rest, place.closest('nav')?.getBoundingClientRect().bottom ?? 0)
      hero.style.setProperty('--cat-left', `${rest.x - box.left}px`)
      hero.style.setProperty('--cat-size', `${size}px`)
      resize(el, `${size}px`)
      if (first) {
        // No jump for a page that opens, or widens, already scrolled.
        up = window.scrollY >= touch
        t = up ? 1 : 0
        hero.dataset.cat = up ? 'away' : 'here'
      }
      path?.cancel()
      path = null
      if (Timeline) {
        // As far as the page carries it on the pillow, and a little over.
        const to = touch + size
        path = el.animate(
          { transform: [transformAt(0, 0, rest, home), transformAt(to, 0, rest, home)] },
          { fill: 'both', timeline: new Timeline({ source: document.documentElement }), rangeStart: '0px', rangeEnd: `${to}px` } as KeyframeAnimationOptions,
        )
      }
      hold()
    }
    measure()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(hero)
    ro?.observe(place)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', measure)
      stay()
    }
  }, [slot, cat, on])
}
