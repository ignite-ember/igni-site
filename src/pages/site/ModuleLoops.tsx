import { useEffect, useRef, useState, type RefObject } from 'react'
import { AppsIcon, CheckIcon, PersonIcon, SearchIcon, ThumbsdownIcon, ThumbsupIcon } from '@primer/octicons-react'
import { GRAPH, hopsFrom, NIGHTLY, PARSE, pathTo, QUOTE, REFUND, RETRY, SEND, SHELL } from './codeGraph'
import './ModuleLoops.css'

/* ── What each module does, as a small loop ───────────────────────
 *
 * Four illustrations for the platform scene, each telling one thing
 * without words: a record's life (DocChain), agents waking and sleeping (Fleet),
 * questions finding their code (CodeIndex), feedback improving a
 * model (Factory). A loop only counts steps; ModuleLoops.css moves things
 * between them. It runs while it is on screen, and with reduced motion it
 * holds the step that explains the most.
 */

/** Every step's time, times this. ModuleLoops.css has its own durations at the same pace. */
const PACE = 1.5

function useLoop(ref: RefObject<Element | null>, times: readonly number[], still: number): number {
  const [step, setStep] = useState(still)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let reduced = false
    try {
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      /* No matchMedia: animate. */
    }
    if (reduced) return
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])

  useEffect(() => {
    if (!running) return
    const id = window.setTimeout(() => setStep((s) => (s + 1) % times.length), times[step] * PACE)
    return () => window.clearTimeout(id)
  }, [running, step, times])

  return step
}

/* ── DocChain: one record's life. Every version is kept, what is built on
 * it goes stale, people approve it, and each reader sees only their own. ── */

const DOC_TIMES = [1300, 1900, 450, 450, 1700, 750, 1500, 1200, 2300] as const
const DOC_SAYS = [
  'Records, linked to their sources', 'Every version kept', 'What it changes goes stale', 'What it changes goes stale', 'What it changes goes stale',
  'Approved, on the record', 'Approved, on the record', 'Up to date again', 'Each reader sees only theirs',
]
const DOCS = [
  ['Handbook', 1],
  ['Risk register', 39],
  ['Audit report', 77],
] as const
const WIRES = ['M118 57H126Q136 57 136 47V27Q136 17 146 17H155', 'M118 57H155', 'M118 57H126Q136 57 136 67V83Q136 93 146 93H155']
const APPROVERS = ['Legal', 'Risk']

export function DocLoop() {
  const ref = useRef<SVGSVGElement>(null)
  const step = useLoop(ref, DOC_TIMES, 4)
  const changed = step >= 1 && step < 7
  return (
    <svg ref={ref} className="ml-docs" viewBox="0 0 290 136" aria-hidden="true">
      {WIRES.map((d, i) => {
        const on = step >= 2 + i && step < 7
        const hidden = step === 8 && i === 1
        return (
          <g key={d} className={hidden ? 'ml-gone is-gone' : 'ml-gone'}>
            <path className="ml-wire" d={d} />
            <path className={`ml-wire ml-wire--on${on ? ' is-on' : ''}`} d={d} pathLength={1} />
          </g>
        )
      })}
      {/* The versions before this one, which come out from behind it. */}
      {[2, 1].map((back) => (
        <g key={back} className="ml-version" style={{ transform: `translateY(${step === 1 ? -back * 17 : 0}px)`, opacity: step === 1 ? 1 : 0 }}>
          <rect x={1 + back * 4} y={35} width={117 - back * 8} height={44} rx={10} />
          <text x={12 + back * 4} y={47}>{`v${4 - back}`}</text>
        </g>
      ))}
      <g className={`ml-doc ml-doc--source${changed ? ' is-changed' : ''}`} transform="translate(1 35)">
        <rect width="117" height="44" rx="10" />
        <text x="12" y="19">Claims policy</text>
        <text x="12" y="34" className="ml-doc-state">{step === 0 ? 'v3' : step < 5 ? 'v4, changed now' : 'v4, approved'}</text>
      </g>
      {APPROVERS.map((who, i) => (
        <g key={who} transform={`translate(${1 + i * 60} 87)`}>
          <g className={`ml-stamp${step >= 5 + i && step < 8 ? ' is-in' : ''}`}>
            <rect width="57" height="21" rx="10.5" />
            <g transform="translate(8 5)">
              <CheckIcon size={12} />
            </g>
            <text x="24" y="14.5">{who}</text>
          </g>
        </g>
      ))}
      {DOCS.map(([name, y], i) => {
        const stale = step >= 2 + i && step < 7
        // A record a reader may not open looks like one that does not exist.
        const hidden = step === 8 && i === 1
        return (
          <g key={name} transform={`translate(155 ${y})`} className={hidden ? 'ml-gone is-gone' : 'ml-gone'}>
            <g className={`ml-doc${stale ? ' is-stale' : ''}`}>
              <rect width="134" height="32" rx="10" />
              <text x="12" y="20.5">{name}</text>
              <text x="123" y="20" textAnchor="end" className="ml-doc-tag">stale</text>
              <g className="ml-doc-ok" transform="translate(111 10)">
                <CheckIcon size={12} />
              </g>
            </g>
          </g>
        )
      })}
      <text key={DOC_SAYS[step]} x="1" y="131" className="ml-says">{DOC_SAYS[step]}</text>
    </svg>
  )
}

/* ── Fleet: every agent keeps its own place, and is on or off. ── */

/** Seven across and five down (ModuleLoops.css). */
const CELLS = 35
const APPS = new Set([3, 8, 19, 25, 30])
/** The order they wake in: all over the fleet, never the neighbour. */
const WAKES = Array.from({ length: CELLS }, (_, i) => (i * 13 + 5) % CELLS)
const AWAKE = 9
const FLEET_TIMES = WAKES.map((_, i) => [520, 260, 700, 340][i % 4])

export function FleetLoop() {
  const ref = useRef<HTMLDivElement>(null)
  const step = useLoop(ref, FLEET_TIMES, 0)
  const awake = new Set(Array.from({ length: AWAKE }, (_, i) => WAKES[(step + i) % CELLS]))
  return (
    <div ref={ref} className="ml-fleet" aria-hidden="true">
      {Array.from({ length: CELLS }, (_, i) => (
        <span key={i} className={awake.has(i) ? 'ml-agent is-on' : 'ml-agent'}>
          {APPS.has(i) ? <AppsIcon size={12} /> : <PersonIcon size={12} />}
        </span>
      ))}
    </div>
  )
}

/* ── CodeIndex: the whole codebase as a graph, and what a question finds
 * in it. The camera pulls back to the whole, then goes in. ── */

const VIEW = { w: 250, h: 170 }
type View = {
  ask: string
  ms: number
  /** Where the camera looks, and how close. Left out: nearly the whole graph. */
  at?: { x: number; y: number; z: number }
  /** What lights up, each with how many beats it waits. */
  lit?: Map<number, number>
  /** Only lines between neighbours in this order light up. */
  path?: number[]
  names?: number[]
  note?: { node: number; text: string }
  /** Drawn by how much depends on each. */
  heat?: boolean
}

const { nodes: NODES, edges: EDGES } = GRAPH
/** The camera moves gently: from here to half as close again, no further. */
const WHOLE = 1.08
/** Close enough to read a name; `dx` leaves it room on the right. */
const near = (n: number, dx = 12, z = 1.5) => ({ x: NODES[n].x + dx, y: NODES[n].y, z })
const set = (...ids: number[]) => new Map(ids.map((id, i) => [id, i]))
const BREAKS = new Map(hopsFrom(QUOTE).flatMap((h, id) => (h <= 3 ? [[id, h * 2] as [number, number]] : [])))
const BUSY = [PARSE, SEND, QUOTE, SHELL]
const PATH = pathTo(REFUND, SHELL)

const VIEWS: View[] = [
  { ask: 'who calls send_webhook', ms: 2400 },
  { ask: 'who calls send_webhook', ms: 4000, at: near(SEND, 6, 1.45), lit: set(SEND, RETRY, NIGHTLY, REFUND), names: [SEND, RETRY, NIGHTLY, REFUND] },
  { ask: 'depended on, not tested', ms: 2800, heat: true, lit: set(...BUSY) },
  { ask: 'depended on, not tested', ms: 3600, at: near(PARSE), lit: set(PARSE), names: [PARSE], note: { node: PARSE, text: 'no test' }, heat: true },
  { ask: 'what could this PR break', ms: 2800, at: near(QUOTE), lit: set(QUOTE), names: [QUOTE] },
  { ask: 'what could this PR break', ms: 3400, at: near(QUOTE, 0, 1.25), lit: BREAKS, names: [QUOTE] },
  { ask: 'what reaches run_shell', ms: 3000, lit: set(...PATH), path: PATH },
  { ask: 'what reaches run_shell', ms: 3600, at: near(SHELL, 4), lit: set(...PATH), path: PATH, names: [SHELL] },
]
const CODE_TIMES = VIEWS.map((v) => v.ms)

function litEdge({ lit, path }: View, a: number, b: number): number | null {
  if (!lit) return null
  if (path) {
    const [i, j] = [path.indexOf(a), path.indexOf(b)]
    return i >= 0 && j >= 0 && Math.abs(i - j) === 1 ? Math.min(i, j) : null
  }
  const [la, lb] = [lit.get(a), lit.get(b)]
  // A line belongs to the step that crosses it, not to two in the same step.
  return la !== undefined && lb !== undefined && (la === 0 || lb === 0 || Math.abs(la - lb) === 2) ? Math.min(la, lb) : null
}

export function CodeLoop() {
  const ref = useRef<HTMLDivElement>(null)
  const step = useLoop(ref, CODE_TIMES, 1)
  const view = VIEWS[step]
  const { x, y, z } = view.at ?? { x: VIEW.w / 2, y: VIEW.h / 2, z: WHOLE }
  // The names sit under the search field's floor, so the middle is a bit low.
  const middle = VIEW.h / 2 + (view.at ? 12 : 0)
  const wait = (beats: number) => ({ transitionDelay: `${((view.at ? 0.5 : 0.25) + beats * 0.16) * PACE}s` })
  return (
    <div ref={ref} className="ml-code" aria-hidden="true">
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMid slice">
        <g className="ml-camera" style={{ transform: `translate(${VIEW.w / 2 - x * z}px, ${middle - y * z}px) scale(${z})` }}>
          {EDGES.map(({ a, b, d }) => {
            const beat = litEdge(view, a, b)
            return <path key={d} className={beat === null ? '' : 'is-lit'} style={beat === null ? undefined : wait(beat + 0.5)} d={d} />
          })}
          {NODES.map((n, id) => {
            const beat = view.lit?.get(id)
            const big = view.heat && BUSY.includes(id) ? 1.35 : 1
            return (
              <circle
                key={id}
                className={beat === undefined ? '' : 'is-lit'}
                style={{ ...(beat === undefined ? undefined : wait(beat)), transform: `scale(${big})` }}
                cx={n.x} cy={n.y} r={n.r}
              />
            )
          })}
          {NODES.map((n, id) => {
            if (!n.name) return null
            const shown = view.names?.includes(id)
            const note = view.note?.node === id ? view.note.text : null
            const closest = view.at ? z : 1.5
            return (
              <g key={id} className={shown ? 'ml-name is-in' : 'ml-name'} transform={`translate(${n.x + n.r * (note ? 1.35 : 1) + 1.6} ${n.y}) scale(${1 / closest})`}>
                <text dy="3.5">{n.name}</text>
                {note && <text dy="17" className="ml-name-note">{note}</text>}
              </g>
            )
          })}
        </g>
      </svg>
      <div className="ml-search">
        <SearchIcon size={12} />
        <span key={view.ask} style={{ '--n': view.ask.length } as React.CSSProperties}>{view.ask}</span>
      </div>
    </div>
  )
}

/* ── Factory: people use the model and say good or bad; it gets better
 * with both. ── */

const ROUNDS = [
  { said: 'Found the right clause', good: true },
  { said: 'Missed the deadline', good: false },
  { said: 'Good tone for a client', good: true },
  { said: 'Too long', good: false },
]
const FACTORY_PHASES = 3
/** A message, its thumb, then the model takes it in. */
const FACTORY_TIMES = ROUNDS.flatMap(() => [900, 700, 1100])
const BASE = 52

export function FactoryLoop() {
  const ref = useRef<HTMLDivElement>(null)
  const step = useLoop(ref, FACTORY_TIMES, FACTORY_TIMES.length - 1)
  const round = Math.floor(step / FACTORY_PHASES)
  const phase = step % FACTORY_PHASES
  const learned = round + (phase === 2 ? 1 : 0)
  const { said, good } = ROUNDS[round]
  return (
    <div ref={ref} className="ml-factory" aria-hidden="true">
      <div key={round} className={`ml-said${phase === 2 ? ' is-learned' : ''}`}>
        <span>{said}</span>
        <b className={`${good ? 'is-good' : 'is-bad'}${phase > 0 ? ' is-in' : ''}`}>{good ? <ThumbsupIcon size={12} /> : <ThumbsdownIcon size={12} />}</b>
      </div>
      <div className="ml-bar">
        <span>Base model</span>
        <i style={{ width: `${BASE}%` }} />
      </div>
      <div className={`ml-bar ml-bar--ours${phase === 2 ? ' is-growing' : ''}`}>
        <span>Your model</span>
        <i style={{ width: `${BASE + 4 + learned * 10}%` }} />
      </div>
    </div>
  )
}
