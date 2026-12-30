import { useEffect } from 'react'

/* ── Things lean towards the pointer ──────────────────────────────
 *
 * The thing under the pointer rises, comes a little closer, and moves
 * towards the pointer: up when it is above the middle, left when it is to
 * the left. Everything else in the same section moves towards it too, a
 * tenth as far. One spring moves them all.
 *
 * It writes `transform`; `scale` belongs to the arrival (ap-arrive) and
 * `translate` to the phone stage.
 */

const ITEMS = [
  '.ap-tile', '.ap-core', '.landing-stat', '.lp-playlist-item', '.lp-scn-visual', '.lp-sec-card', '.lp-guarantee', '.lp-zones-shot',
  '.lp-ext-visual', '.lp-embed-stage', '.lp-module', '.lp-path-step', '.landing-btn-primary', '.landing-btn-secondary', '.ms-rig', '.dx-tile',
].join(',')

const REACH = 3.5
const OTHERS = 0.1
const RISE = 1.25
/** How much wider the thing gets, so large and small ones grow alike. */
const GROW = 14
const STIFFNESS = 170
const DAMPING = 19

type Lean = { x: number; y: number; z: number; vx: number; vy: number; vz: number; tx: number; ty: number; tz: number }

const clamp = (v: number) => Math.min(1, Math.max(-1, v))

/** Where a thing goes for a pointer at `px, py`, from its middle and size. */
export function leanTo(px: number, py: number, box: { cx: number; cy: number; w: number; h: number }, focused: boolean) {
  if (focused) {
    const y = clamp((py - box.cy) / (box.h / 2)) * REACH - RISE
    // Up is where it is noticed most, so it goes half as far that way.
    return { x: clamp((px - box.cx) / (box.w / 2)) * REACH, y: y < 0 ? y / 2 : y }
  }
  const [dx, dy] = [px - box.cx, py - box.cy]
  const far = Math.hypot(dx, dy) || 1
  return { x: (dx / far) * REACH * OTHERS, y: (dy / far) * REACH * OTHERS }
}

export function useLean(selector: string) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(selector)
    if (!root || typeof window.matchMedia !== 'function') return
    const allowed = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    const moving = new Map<HTMLElement, Lean>()
    let pointer: { x: number; y: number; over: Element | null } | null = null
    let frame = 0
    let last = 0

    const aim = () => {
      for (const s of moving.values()) s.tx = s.ty = s.tz = 0
      const focus = pointer?.over?.closest<HTMLElement>(ITEMS)
      if (!pointer || !focus || !root.contains(focus) || !allowed.matches) return
      const section = focus.closest('section') ?? root
      // All reads come before any write, so this is one layout a frame.
      section.querySelectorAll<HTMLElement>(ITEMS).forEach((el) => {
        // What holds the focused thing stays, or it would carry it along.
        if (el !== focus && (el.contains(focus) || focus.contains(el))) return
        if (el.closest('[data-moving]')) return
        const r = el.getBoundingClientRect()
        if (r.bottom < 0 || r.top > window.innerHeight || !r.width) return
        const s = moving.get(el) ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 0 }
        moving.set(el, s)
        const box = { cx: r.left + r.width / 2 - s.x, cy: r.top + r.height / 2 - s.y, w: r.width, h: r.height }
        const to = leanTo(pointer!.x, pointer!.y, box, el === focus)
        s.tx = to.x
        s.ty = to.y
        s.tz = el === focus ? 1 : 0
      })
    }

    const tick = (now: number) => {
      aim()
      let left = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
      last = now
      const steps = Math.ceil(left * 240)
      left /= steps
      let busy = false
      const widths = new Map([...moving].map(([el]) => [el, el.offsetWidth]))
      for (const [el, s] of moving) {
        for (let i = 0; i < steps; i++) {
          s.vx += (STIFFNESS * (s.tx - s.x) - DAMPING * s.vx) * left
          s.vy += (STIFFNESS * (s.ty - s.y) - DAMPING * s.vy) * left
          s.vz += (STIFFNESS * (s.tz - s.z) - DAMPING * s.vz) * left
          s.x += s.vx * left
          s.y += s.vy * left
          s.z += s.vz * left
        }
        const off = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.tz - s.z) * 10
        const speed = Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vz) * 10
        if (off > 0.02 || speed > 0.05) busy = true
        else if (!s.tx && !s.ty && !s.tz) {
          moving.delete(el)
          el.style.transform = ''
          continue
        }
        const size = 1 + s.z * Math.min(0.06, GROW / (widths.get(el) || 1))
        el.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px) scale(${size.toFixed(4)})`
      }
      if (busy) frame = requestAnimationFrame(tick)
      else frame = last = 0
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pointer = { x: e.clientX, y: e.clientY, over: e.target instanceof Element ? e.target : null }
      wake()
    }
    // The page moved under a pointer that did not.
    const scroll = () => {
      if (!pointer || !moving.size) return
      pointer.over = document.elementFromPoint(pointer.x, pointer.y)
      wake()
    }
    const leave = () => {
      pointer = null
      wake()
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('scroll', scroll, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('scroll', scroll)
      document.documentElement.removeEventListener('pointerleave', leave)
      for (const el of moving.keys()) el.style.transform = ''
    }
  }, [selector])
}
