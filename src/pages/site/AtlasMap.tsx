import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AlertIcon, CheckIcon, LawIcon, MailIcon, PersonIcon, SparkleFillIcon } from '@primer/octicons-react'
import { HOURS, EVENTS, LINKS, ORDER, STORY, STORY_LINKS, happened, type Link, type States, type TaskEvent } from './atlasRun'
import { reducedMotion } from './stageTime'
import './AtlasMap.css'

const ICONS = { mail: MailIcon, rule: LawIcon, alarm: AlertIcon, agent: SparkleFillIcon, person: PersonIcon, result: CheckIcon }

function path(from: TaskEvent, to: TaskEvent) {
  const mid = (from.x + to.x) / 2
  return `M${from.x} ${from.y}C${mid} ${from.y} ${mid} ${to.y} ${to.x} ${to.y}`
}

function TaskMap({ kind, events, links, states, pan, on }: {
  kind: 'company' | 'story'
  events: TaskEvent[]
  links: Link[]
  states: States
  pan: number
  on: boolean
}) {
  const event = (name: string) => events.find((e) => e.name === name)!
  return (
    <svg className={`am am--${kind}${on ? ' is-shown' : ''}`} viewBox="0 0 1000 270" aria-hidden="true">
      <g className="am-pan" style={{ '--pan': `${pan}rem` } as CSSProperties}>
        {kind === 'company' &&
          HOURS.map((h) => (
            <g key={h.name} className="am-hour">
              <path d={`M${h.x} 26V262`} />
              <text x={h.x} y="16">{h.name}</text>
            </g>
          ))}
        {links.map(([a, b]) => {
          const to = states[b]
          const d = path(event(a), event(b))
          const there = to !== 'off' && states[a] !== 'off'
          return (
            <g key={`${a}-${b}`}>
              {/* A line grows from what happened to what came of it. */}
              <path d={d} pathLength={1} className={`am-line${there ? ' is-there' : ''}${to === 'dropped' ? ' is-dropped' : ''}`} />
              <path d={d} pathLength={1} className={there && (to === 'run' || to === 'wait') ? 'am-light is-on' : 'am-light'} />
            </g>
          )
        })}
        {events.map((e) => {
          const Icon = ICONS[e.kind]
          const starts = !links.some(([, to]) => to === e.name)
          return (
            <g key={e.name} className={`am-event is-${states[e.name]}${starts ? ' is-start' : ''}`} transform={`translate(${e.x} ${e.y})`}>
              <circle className="am-halo" r="17" />
              <circle className="am-body" r="17" />
              <g transform="translate(-8 -8)" className="am-icon">
                <Icon size={16} />
              </g>
              <text y="38">{e.name}</text>
              {e.note && <text y="55" className="am-says">{e.note}</text>}
            </g>
          )
        })}
      </g>
    </svg>
  )
}

/** The company's tasks: what started them, what changed them, and how they touch. */
export function CompanyMap({ states, pan = 0, on = true }: { states: States; pan?: number; on?: boolean }) {
  return <TaskMap kind="company" events={EVENTS} links={LINKS} states={states} pan={pan} on={on} />
}

/** One task's story. */
export function StoryMap({ states, pan = 0, on = true }: { states: States; pan?: number; on?: boolean }) {
  return <TaskMap kind="story" events={STORY} links={STORY_LINKS} states={states} pan={pan} on={on} />
}

/** Beats of the home page's loop: everything that happens, and a rest with all of it done. */
const LOOP = ORDER.length + 7
/** Held with reduced motion: the story well under way, and a person's turn. */
const STILL = 11

/** Work as it grows, over and over while it is on screen: the platform scene's Atlas tile. */
export function AtlasLoop() {
  const box = useRef<HTMLDivElement>(null)
  const [beat, setBeat] = useState(STILL)
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined' || reducedMotion()) return
    let id = 0
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearInterval(id)
        if (e.isIntersecting) id = window.setInterval(() => setBeat((b) => (b % LOOP) + 1), 900)
      },
      { threshold: 0.3 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearInterval(id)
    }
  }, [])
  return (
    <div ref={box} className="am-loop">
      <CompanyMap states={happened(beat)} />
    </div>
  )
}
