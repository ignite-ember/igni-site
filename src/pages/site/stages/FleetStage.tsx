import { AppsIcon, CalendarIcon, CheckIcon, MoonIcon, PersonIcon, ServerIcon, WebhookIcon, ZapIcon } from '@primer/octicons-react'
import { shuffled } from '../codeGraph'
import { Card, Row } from './Card'
import type { DrawingProps } from './ProductStage'

/* Fleet: a square for every agent. It is on or it is off. The wake time is
 * the measured one (the page's proof section). */

const CELLS = 96
const app = (i: number) => (i * 7) % 11 === 3
/** All over the fleet, never the neighbour. */
const ORDER = shuffled(CELLS, 5)
/** In sight on every screen, beside the card. */
const CALLED = [41, 26, 60]
const ONE = CALLED[0]

function awake(scene: number, beat: number): Set<number> {
  if (scene === 0) return new Set(Array.from({ length: 22 }, (_, i) => ORDER[(Math.min(beat, 40) + i) % CELLS]))
  if (scene === 1) return new Set(CALLED.filter((_, i) => beat >= 2 + i * 3))
  if (scene === 2) return new Set([ONE, ...ORDER.slice(4, 14)])
  return new Set(ORDER.slice(4, 14).slice(Math.max(0, beat - 1)).concat(beat < 3 ? [ONE] : []))
}

export function FleetStage({ scene, beat }: DrawingProps) {
  const on = awake(scene, beat)
  const left = scene === 3 ? on.size : 0
  return (
    <>
      <div className="ps-fleet" data-beside={scene > 0 || undefined}>
        {Array.from({ length: CELLS }, (_, i) => (
          <span key={i} className={`${on.has(i) ? 'is-on' : ''}${scene === 2 && i === ONE ? ' is-one' : ''}`}>
            {app(i) ? <AppsIcon size={20} /> : <PersonIcon size={20} />}
          </span>
        ))}
      </div>
      <Card on={scene === 1} head={<><ZapIcon size={16} /> Something needs an agent</>}>
        <Row on={beat >= 2}><b><PersonIcon size={16} /> A person connects</b></Row>
        <Row on={beat >= 5}><b><WebhookIcon size={16} /> Your service sends an event</b></Row>
        <Row on={beat >= 8}><b><CalendarIcon size={16} /> Its own schedule comes due</b></Row>
      </Card>
      <Card on={scene === 2} head={<><ServerIcon size={16} /> Maria&rsquo;s agent, laptop closed</>}>
        <Row on={beat >= 2}><b><CheckIcon size={16} /> Read the failing test</b></Row>
        <Row on={beat >= 4}><b><CheckIcon size={16} /> Fixed it in its own workspace</b></Row>
        <Row on={beat >= 6}><b><CheckIcon size={16} /> Told Maria it is done</b></Row>
      </Card>
      <Card on={scene === 3} head={<><MoonIcon size={16} /> Going back to sleep</>}>
        <Row on>
          Memory in use
          <span className="ps-meter"><i style={{ transform: `scaleX(${left / 11})` }} /></span>
        </Row>
        <Row on={beat >= 3}>Paused after 10 seconds idle. When memory is short, suspended to disk.</Row>
      </Card>
    </>
  )
}
