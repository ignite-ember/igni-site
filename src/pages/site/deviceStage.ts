import type { Duo } from './duo3d'

/**
 * The motion of the phone stage (MobileStage.tsx).
 *
 * Every frame is drawn from one number, `at`: 0 is the first scene, 1 the
 * second, and what is between two whole numbers is a movement. A finger, a
 * trackpad or a tab moves `at`, so a swipe can be held anywhere.
 *
 * The movements are igni mobile's own (its chatsSwipe.ts, mobile.css and
 * ui-phone's phone.css), with one difference: what goes past the phone's
 * edge is dimmed, not hidden.
 *   0 to 1  the chat, three quarters of a screen aside, slides back over
 *           the chats; then the ask comes up from below, a dialogue on
 *           top of the chat, which stays as it was. A folded iPhone Duo comes in
 *           beside the phone, locked, and the same ask rises onto its Lock
 *           Screen from below.
 *   1 to 2  the phone leaves to the left, and the Duo comes to the middle,
 *           grows and opens: the chat on one half, the terminal on the other.
 *   2 to 3  nothing moves: once there, someone goes through the files on the
 *           right half (filesWalk.ts); the chat beside them stays.
 */

export type Box = { x: number; y: number; w: number; h: number; r: number }
export type Device = Box & { bezel: number }
export type Layout = {
  width: number
  chats: Device
  ask: Device
  /** The folded Duo beside it. */
  duo: Device
  fold: Device
}

/** igni mobile's own measures. */
export const REVEAL = 0.75
/** The ask's top edge in its place, in points. It waits below the screen. */
const ASK_TOP = 342
/** An iPhone's screen, in points, which the measures above are in. */
export const POINTS = { w: 393, h: 852 }
/** The Duo's outer screen, folded, in points, and the ask on it. */
export const DUO = { w: 432, h: 628, card: { y: 408 } }
/** How thick each half is, for its width. */
const THICK = 0.058
/** Its open screen's width, in points. */
const OPEN = 890

const SCENES = 4
/** How much of the stage's width a finger crosses for a whole scene. */
const REACH = 0.5
const STEP_MS = 975
/** From the last scene to the first: gone by, nothing until, there by. */
const VOID_MS = { out: 380, back: 620, in: 1040 }
const OPEN_MS = 900
/** From the chats to the ask: there is more to follow. */
const ASK_MS = 1500
/** Where the opening scene starts from when it is first seen: the chat, alone. */
export const ARRIVE_FROM = 0.36
/** How far the 3D Duo's canvas goes past the stage, above and below. */
export const DUO_ROOM = 48

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (from: number, to: number, v: number) => {
  const x = clamp((v - from) / (to - from))
  return x * x * (3 - 2 * x)
}
const mix = (a: Device, b: Device, t: number): Device => ({
  x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t), r: lerp(a.r, b.r, t), bezel: lerp(a.bezel, b.bezel, t),
})

/** Where everything stands at `at`. Slides are shares of the screen's width. */
export function scene(at: number) {
  return {
    chat: REVEAL * (1 - smooth(0, ARRIVE_FROM, at)),
    /** The ask in the app: 0 is below the screen, 1 in its place. */
    ask: smooth(0.4, 1, at),
    /** The phone: 1 is past the stage's left edge. */
    leave: smooth(1, 1.5, at),
    /** The folded Duo: 0 is past the window's right edge, 1 beside the phone.
     * Not before ARRIVE_FROM, or it would show, and leave, as the stage is
     * first seen. */
    duo: smooth(ARRIVE_FROM, 0.94, at),
    /** The ask on its Lock Screen: 0 is below the screen, 1 in its place. */
    card: smooth(0.62, 1, at),
    /** The Duo's hinge: 1 is on the middle of the stage. */
    centre: smooth(1, 1.5, at),
    /** 1 is open. */
    cover: smooth(1.12, 1.97, at),
  }
}

type Options = {
  /** The Duo in 3D, once it is loaded; until then, and without WebGL, it is drawn in CSS. */
  duo?: () => Duo | null
  stage: HTMLElement
  /** Holds the stage, the notes and the titles. */
  root: HTMLElement
  layout: (width: number) => Layout
  reduced: () => boolean
  onScene: (scene: number) => void
}

type Drag = { id: number; x: number; at: number; lastX: number; lastTime: number; v: number; held: boolean }

export class DeviceStage {
  private at = 0
  private frame = 0
  private goal = 0
  private width = 0
  private drag: Drag | null = null
  private wheelEnd = 0
  private wheelFrom = 0
  private wheelSpent = false
  private wheelLast = 0
  private readonly undo: (() => void)[] = []
  private readonly o: Options

  constructor(o: Options) {
    this.o = o
    const { stage } = o
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      stage.addEventListener(type, fn, opts)
      this.undo.push(() => stage.removeEventListener(type, fn, opts))
    }
    on('pointerdown', this.down)
    on('pointermove', this.move)
    on('pointerup', this.up)
    on('pointercancel', this.up)
    on('wheel', this.wheel, { passive: false })
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.paint())
      ro.observe(stage)
      this.undo.push(() => ro.disconnect())
    }
    if (typeof IntersectionObserver !== 'undefined' && !o.reduced()) {
      // First the phone with the chat on it; seen, the chat is swiped aside.
      this.at = ARRIVE_FROM
      const io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return
          io.disconnect()
          if (this.at === ARRIVE_FROM && !this.frame) this.glide(0, STEP_MS)
        },
        { threshold: 0.6 },
      )
      io.observe(stage)
      this.undo.push(() => io.disconnect())
    }
    this.paint()
  }

  /** Draws where it stands again, as when the 3D Duo has come in. */
  refresh() {
    this.paint()
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    window.clearTimeout(this.wheelEnd)
    this.undo.forEach((f) => f())
  }

  /** One scene on or back, never more: a press while it moves is not saved up.
   * After the last comes the first. */
  step(by: 1 | -1) {
    if (this.frame) return
    const next = by > 0 ? (this.goal + 1) % SCENES : Math.max(0, this.goal - 1)
    this.o.onScene(next)
    if (this.o.reduced()) {
      this.stop()
      this.at = this.goal = next
      this.paint()
      return
    }
    if (next === 0 && this.at > SCENES - 1.5) return this.restart()
    const opens = Math.min(this.at, next) < 1.9 && Math.max(this.at, next) > 1.1
    this.glide(next, opens ? OPEN_MS : Math.min(this.at, next) < 0.9 ? ASK_MS : STEP_MS, false, opens)
  }

  private stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.fade(1)
  }

  private fade(to: number) {
    const all = this.o.stage.parentElement
    if (all) all.style.opacity = to === 1 ? '' : String(to)
  }

  /** From the last scene to the first: not back through all of them, but out,
   * a moment of nothing, and in again as the stage was first seen. */
  private restart() {
    this.stop()
    this.goal = 0
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = now - start
      if (t >= VOID_MS.in) return this.glide(0, STEP_MS)
      if (t >= VOID_MS.out && this.at !== ARRIVE_FROM) {
        this.at = ARRIVE_FROM
        this.paint()
      }
      this.fade(t < VOID_MS.back ? 1 - smooth(0, VOID_MS.out, t) : smooth(VOID_MS.back, VOID_MS.in, t))
      this.frame = requestAnimationFrame(tick)
    }
    this.frame = requestAnimationFrame(tick)
  }

  /** To a scene, in `ms`; `thrown` starts at speed, as a finger lets go. */
  private glide(to: number, ms: number, thrown = false, prompt = false) {
    this.stop()
    this.goal = to
    const from = this.at
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const x = clamp((now - start) / ms)
      // The opening answers at once: its parts start softly by themselves.
      const eased = thrown ? 1 - (1 - x) ** 3 : prompt ? 1 - (1 - x) ** 1.6 : x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2
      this.at = x === 1 ? to : lerp(from, to, eased)
      this.frame = x < 1 ? requestAnimationFrame(tick) : 0
      this.paint()
    }
    this.frame = requestAnimationFrame(tick)
  }

  private release(v: number, from: number) {
    // The app's own rule: a flick wins, otherwise the nearer side.
    const by = Math.abs(v) > 0.9 ? Math.sign(v) : Math.round(this.at - from)
    const next = clamp(from + clamp(by, -1, 1), 0, SCENES - 1)
    this.o.onScene(next)
    const slow = Math.min(this.at, next) < 0.9 ? 1.5 : 1
    this.glide(next, (325 + 520 * Math.abs(next - this.at)) * slow, true)
  }

  /* ── A finger, a mouse ── */

  private down = (e: PointerEvent) => {
    if (e.button !== 0) return
    this.drag = { id: e.pointerId, x: e.clientX, at: this.at, lastX: e.clientX, lastTime: e.timeStamp, v: 0, held: false }
  }

  private move = (e: PointerEvent) => {
    const d = this.drag
    if (!d || d.id !== e.pointerId) return
    if (!d.held) {
      // The app's slop: 8 points before a touch is a drag.
      if (Math.abs(e.clientX - d.x) < 8) return
      this.stop()
      d.held = true
      d.x = e.clientX
      d.at = this.at
      this.o.stage.setPointerCapture?.(e.pointerId)
      this.o.stage.dataset.held = ''
    }
    const reach = this.width * REACH
    const dt = Math.max(1, e.timeStamp - d.lastTime)
    d.v = lerp(d.v, ((d.lastX - e.clientX) / reach / dt) * 1000, 0.4)
    d.lastX = e.clientX
    d.lastTime = e.timeStamp
    if (this.o.reduced()) return
    const from = Math.round(d.at)
    this.at = clamp(d.at + (d.x - e.clientX) / reach, Math.max(0, from - 1), Math.min(SCENES - 1, from + 1))
    this.paint()
  }

  private up = (e: PointerEvent) => {
    const d = this.drag
    if (!d || d.id !== e.pointerId) return
    this.drag = null
    delete this.o.stage.dataset.held
    if (!d.held) return
    if (this.o.reduced()) {
      const dx = d.x - e.clientX
      if (Math.abs(dx) > 40) this.step(dx > 0 ? 1 : -1)
      return
    }
    this.release(d.v, Math.round(d.at))
  }

  /* ── A trackpad ── */

  private wheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    e.preventDefault()
    // One scene a swipe: the trackpad's own coasting must not start another.
    const quiet = e.timeStamp - this.wheelLast > 140
    this.wheelLast = e.timeStamp
    if (quiet) {
      this.wheelSpent = false
      this.wheelFrom = Math.round(this.at)
    }
    if (this.wheelSpent) return
    if (this.o.reduced()) {
      this.wheelSpent = true
      this.step(e.deltaX > 0 ? 1 : -1)
      return
    }
    this.stop()
    this.at = clamp(this.at + e.deltaX / (this.width * REACH), 0, SCENES - 1)
    this.paint()
    window.clearTimeout(this.wheelEnd)
    const moved = this.at - this.wheelFrom
    if (Math.abs(moved) > 0.4) {
      this.wheelSpent = true
      this.release(Math.sign(moved) * 2, this.wheelFrom)
    } else {
      this.wheelEnd = window.setTimeout(() => this.release(0, this.wheelFrom), 120)
    }
  }

  /* ── The drawing ── */

  /** The canvas is only as wide as the open Duo, and goes where its hinge goes:
   * every pixel of it is drawn 120 times a second on a fast screen. */
  private paintDuo(duo: Duo, canvas: HTMLElement | null, s: ReturnType<typeof scene>, pose: { x: number; y: number; width: number }, k: number, open: boolean, device: Device, openWidth: number) {
    if (!canvas) return
    const seen = s.duo > 0
    canvas.style.visibility = seen ? 'visible' : 'hidden'
    if (!seen) return
    const tall = this.o.stage.clientHeight + 2 * DUO_ROOM
    const at = open ? { x: device.x + device.w / 2, y: device.y + device.h / 2, width: device.w - 2 * device.bezel } : pose
    const wide = Math.ceil(openWidth * k) + 2 * DUO_ROOM
    const left = Math.round(at.x * k - wide / 2)
    canvas.style.width = `${wide}px`
    canvas.style.height = `${tall}px`
    canvas.style.translate = `${left}px ${-DUO_ROOM}px`
    // Open, it lies beneath the pages that lie on its screen.
    canvas.style.zIndex = open ? '0' : '7'
    duo.size(wide, tall)
    duo.paint({ x: at.x * k - left, y: at.y * k + DUO_ROOM, width: at.width * k, open: s.cover, card: s.card })
  }

  /** The Duo drawn in CSS, for where there is no 3D one. */
  private paintBook(book: HTMLElement, s: ReturnType<typeof scene>, { w, r, bezel }: { w: number; r: number; bezel: number }, size: number, px: (v: number) => string) {
    const find = (name: string) => book.querySelector<HTMLElement>(`[data-ms="${name}"]`)
    const spine = r * 0.2 * (1 - smooth(0, 0.12, s.cover))
    const point = (w / 2 - 2 * bezel) / DUO.w
    const set = (name: string, v: string) => book.style.setProperty(name, v)
    set('--ms-bezel', px(bezel))
    set('--ms-round', px(r))
    set('--ms-inner', px(r - bezel))
    set('--ms-spine', px(spine))
    set('--ms-lock-point', px(point))
    set('--ms-point', px((w - 2 * bezel) / OPEN))
    const thick = (w / 2) * THICK
    set('--ms-thick', px(thick))
    // As iOS does it: the outer screen goes out, the half that stays lights
    // up, and the half that turns comes out of the dark, and into focus.
    set('--ms-outer', String(1 - smooth(0.2, 0.46, s.cover)))
    set('--ms-inner-lit', String(smooth(0.08, 0.42, s.cover)))
    set('--ms-turned-lit', String(smooth(0.5, 0.92, s.cover)))
    set('--ms-focus', String(smooth(0.62, 0.99, s.cover)))
    const body = find('body')
    if (body) body.style.transform = `scale3d(${size.toFixed(5)}, ${size.toFixed(5)}, ${size.toFixed(5)}) translateZ(${px(-thick * (1 - s.cover))})`
    const spine3d = find('spine')
    if (spine3d) spine3d.style.transform = `rotateY(${(-90 * s.cover).toFixed(2)}deg) translateX(${px(-thick * 0.5 * s.cover)})`
    const turn = find('cover')
    if (turn) turn.style.transform = `rotateY(${-180 * s.cover}deg)`
    const card = find('lock-ask')
    // In its place it is part of the screen, not a layer of its own.
    if (card) card.style.translate = s.card === 1 ? 'none' : `0 ${px((DUO.h - DUO.card.y + 8) * (1 - s.card) * point)}`
  }

  private paint() {
    const { stage, root } = this.o
    this.width = stage.clientWidth || 1120
    const l = this.o.layout(this.width)
    const k = this.width / l.width
    const { at } = this
    const s = scene(at)
    const find = (name: string) => stage.querySelector<HTMLElement>(`[data-ms="${name}"]`)
    const px = (v: number) => `${(v * k).toFixed(2)}px`

    // Nothing leans towards the pointer while it moves.
    stage.toggleAttribute('data-moving', at !== Math.round(at))

    // The device.
    const phone = at < 1.5
    const open = s.cover === 1
    const device: Device = phone
      ? at <= 1 ? mix(l.chats, l.ask, smooth(0, 1, at)) : { ...l.ask, x: lerp(l.ask.x, -l.ask.w - 60, s.leave) }
      : l.fold
    const screen = {
      x: device.x + device.bezel, y: device.y + device.bezel,
      w: device.w - 2 * device.bezel, h: device.h - 2 * device.bezel, r: Math.max(0, device.r - device.bezel),
    }
    const place = (el: HTMLElement | null, b: Box, seen: boolean) => {
      if (!el) return
      el.style.visibility = seen ? 'visible' : 'hidden'
      if (!seen) return
      el.style.width = px(b.w)
      el.style.height = px(b.h)
      el.style.borderRadius = px(b.r)
      el.style.translate = `${px(b.x)} ${px(b.y)}`
    }
    // Open, the 3D Duo is itself the device.
    const solid = this.o.duo?.() ?? null
    const framed = phone || (open && !solid)
    place(find('device'), device, framed)
    place(find('rim'), device, framed)
    stage.style.setProperty('--ms-edge', px(device.bezel))

    /** A whole screen, `off` screens to the right of the device's own. */
    const page = (name: string, off: number, seen: boolean) => {
      const el = find(name)
      place(el, { ...screen, x: screen.x + off * screen.w }, seen)
      if (!el || !seen) return
      el.style.setProperty('--ms-lift', String(clamp(Math.abs(off) * 8)))
    }
    page('chats', 0, at < ARRIVE_FROM)
    page('chat', s.chat, phone)
    page('fold-terminal', 0, open && at < 3)
    find('fold-terminal')?.style.setProperty('--ms-point', px(screen.w / OPEN))
    page('fold-files', 0, at >= 3)
    find('fold-files')?.style.setProperty('--ms-point', px(screen.w / OPEN))
    // The status bar is the phone's: the app moves beneath it.
    page('status-phone', 0, phone)

    // The ask, on the chat, in points of its screen.
    find('chat')?.style.setProperty('--ms-point', px(screen.w / POINTS.w))
    const ask = find('ask')
    if (ask) {
      ask.style.visibility = s.ask > 0 ? 'inherit' : 'hidden'
      ask.style.translate = `0 ${px((POINTS.h - ASK_TOP + 24) * (1 - s.ask) * (screen.w / POINTS.w))}`
    }

    // The Duo, from the moment it comes in, folded, until it is open.
    const book = find('book')
    if (book) {
      // One drawing, at its open size, that only moves and scales: laid out
      // anew each frame, its parts would round to different pixels.
      const { fold, duo } = l
      const side = Math.max(0, document.documentElement.clientWidth - this.width) / 2 / k
      const { w, h, r, bezel } = fold
      const size = lerp((2 * duo.w) / w, 1, s.cover)
      // Its hinge is the middle of the drawing, and the left edge while it is
      // folded. That goes to the middle of the stage, once, and stays there.
      const hinge = lerp(lerp(l.width + side + 20, duo.x, s.duo), fold.x + w / 2, s.centre)
      const cy = lerp(duo.y + duo.h / 2, fold.y + h / 2, s.centre)
      if (solid) this.paintDuo(solid, find('duo'), s, { x: hinge, y: cy, width: (w - 2 * bezel) * size }, k, open, device, l.fold.w)
      place(book, { x: hinge - w / 2, y: cy - h / 2, w, h, r }, s.duo > 0 && !open && !solid)
      if (!solid) this.paintBook(book, s, { w, r, bezel }, size, px)
    }

    root.querySelectorAll<HTMLElement>('[data-words]').forEach((el) => {
      const away = at - Number(el.dataset.words)
      // The notes stand where the next page comes in, so they go first.
      const seen = 1 - (el.tagName === 'UL' ? smooth(0.02, 0.12, Math.abs(away)) : smooth(0.06, 0.34, Math.abs(away)))
      el.style.visibility = seen > 0 ? 'visible' : 'hidden'
      el.style.opacity = String(seen)
      // They go with the swipe, a little.
      el.style.transform = seen < 1 ? `translateX(${(-away * 3).toFixed(2)}rem)` : ''
    })
  }
}
