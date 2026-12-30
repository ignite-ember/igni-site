import { FileIcon, KeyIcon, CommentIcon, PersonIcon } from '@primer/octicons-react'
import type { ReactNode } from 'react'
import type { DrawingProps } from './ProductStage'
import { useHeld } from './useHeld'
import './CompareStage.css'

/* AgentCore on the left, igni on the right, and the same question put to both
 * in every scene: where it runs, what an update leaves, how long a return
 * takes, how the bill goes. The wait on the left lasts the two seconds AWS
 * publishes. The bills are shapes, not amounts. */

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
/** Files in the workspace at the end of each day. The agent is updated on Wednesday. */
const FILES = { aws: [2, 4, 0, 2, 4], igni: [2, 4, 6, 8, 10] }
const METERED = [30, 42, 36, 55, 48, 63, 58, 78, 66, 84, 74, 96]
const FIXED = 46

type Side = 'aws' | 'igni'

const HELD = [
  { icon: <PersonIcon size={20} />, name: 'Your agents' },
  { icon: <FileIcon size={20} />, name: 'Their files' },
  { icon: <CommentIcon size={20} />, name: 'Every prompt' },
  { icon: <KeyIcon size={20} />, name: 'The keys' },
]

const SAID: Record<Side, string[]> = {
  aws: ['In the AWS regions that offer it.', 'An update wipes its session storage.', 'A new VM, once the idle timeout has passed.', 'Metered: hours, calls, records and tokens.'],
  igni: ['On your own servers, air-gapped if you want.', 'The workspace stays until you erase it.', 'The same VM, back from a pause.', 'One fixed licence a year, on hardware you own.'],
}

function Layer({ on, children }: { on: boolean; children: ReactNode }) {
  return <div className={on ? 'cs-layer is-on' : 'cs-layer'}>{children}</div>
}

function Panel({ side, scene, beats }: { side: Side; scene: number; beats: number[] }) {
  const [where, week, wake, bill] = beats
  const day = Math.min(4, Math.floor(week / 2))
  const files = FILES[side][day]
  const back = side === 'igni' ? wake >= 1 : wake >= 5
  return (
    <div className={`cs-side cs-side--${side}`}>
      <strong className="cs-name">{side === 'aws' ? 'AgentCore' : 'igni + Fleet'}</strong>
      <div className="cs-art">
        <Layer on={scene === 0}>
          <span className="cs-place">{side === 'aws' ? 'AWS' : 'Your network'}</span>
          <ul className="cs-held">
            {HELD.map((x, i) => (
              <li key={x.name} className={where > i ? 'is-in' : undefined}>
                {x.icon} {x.name}
              </li>
            ))}
          </ul>
        </Layer>
        <Layer on={scene === 1}>
          <div className="cs-days">
            {DAYS.map((d, i) => (
              <span key={d} className={i === day ? 'is-now' : undefined}>{d}</span>
            ))}
          </div>
          <div className="cs-files">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={i < files ? 'is-in' : undefined}><FileIcon size={20} /></span>
            ))}
          </div>
          <span className={day === 2 ? 'cs-update is-on' : 'cs-update'}>Agent updated</span>
        </Layer>
        <Layer on={scene === 2}>
          <strong className={back ? 'cs-time is-in' : 'cs-time'}>{side === 'aws' ? '~2 s' : '~30 ms'}</strong>
          <span className="cs-wait"><i className={wake >= 1 ? 'is-full' : undefined} /></span>
          <span className="cs-state">{back ? 'Back at work' : 'Starting'}</span>
        </Layer>
        <Layer on={scene === 3}>
          <div className="cs-months">
            {METERED.map((m, i) => (
              <span key={i} className={bill * 2 > i ? 'is-in' : undefined} style={{ height: `${side === 'aws' ? m : FIXED}%` }} />
            ))}
          </div>
          <span className="cs-state">Month by month</span>
        </Layer>
      </div>
      <div className="cs-said">
        {SAID[side].map((s, i) => (
          <p key={s} className={i === scene ? 'is-on' : undefined}>{s}</p>
        ))}
      </div>
    </div>
  )
}

export function CompareStage({ scene, beat }: DrawingProps) {
  const beats = [useHeld(scene === 0, beat), useHeld(scene === 1, beat), useHeld(scene === 2, beat), useHeld(scene === 3, beat)]
  return (
    <div className="cs">
      <Panel side="aws" scene={scene} beats={beats} />
      <Panel side="igni" scene={scene} beats={beats} />
    </div>
  )
}
