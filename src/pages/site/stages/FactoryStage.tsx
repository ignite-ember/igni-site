import { CheckIcon, DatabaseIcon, LockIcon, PackageIcon, PencilIcon, ShieldCheckIcon, SyncIcon, ThumbsdownIcon, ThumbsupIcon, XIcon } from '@primer/octicons-react'
import { shuffled } from '../codeGraph'
import { FACTORY_EVAL } from '../siteData'
import type { DrawingProps } from './ProductStage'
import { useHeld } from './useHeld'

/* The Factory: examples from your data, a test that is frozen, a model that
 * gets better on it, the loop that keeps it learning, and what you keep. The test and its scores are igni 1.0
 * 4B's own (FACTORY_EVAL), a dot for each scenario; the examples are made up. */

const EXAMPLES = [
  { q: 'Is this notice period valid?', kept: true },
  { q: 'Summarise clause 14', kept: true },
  { q: 'Hello?', kept: false },
  { q: 'Which supplier has no exit plan?', kept: true },
  { q: 'Who signs above a million?', kept: true },
  { q: 'Same question, asked twice', kept: false },
  { q: 'Compare both drafts', kept: true },
  { q: 'What changed since May?', kept: true },
]
const { base, tuned, total } = FACTORY_EVAL
/** The order the dots light up in: scattered, the same on every visit. */
const RANK = shuffled(total, 3)

const YOURS = [
  { icon: <PackageIcon size={32} />, name: 'The weights' },
  { icon: <DatabaseIcon size={32} />, name: 'The dataset' },
  { icon: <ShieldCheckIcon size={32} />, name: 'The test' },
]

/* Autopilot: every dialogue is studied, thumb or no thumb, and becomes part of
 * the dataset the next version is tuned on. One version does not beat the one
 * before it, and does not ship. */
const DIALOGUES = [
  { ask: 'When does the lease end?', sign: 'Right first time', icon: <ThumbsupIcon size={16} />, learned: 'A good answer, kept' },
  { ask: 'Draft the notice letter', sign: 'Shorter, please', icon: <PencilIcon size={16} />, learned: 'Letters stay under a page' },
  { ask: 'Is clause 9 a risk?', sign: 'Missed the cap', icon: <ThumbsdownIcon size={16} />, learned: 'Always check the cap' },
  { ask: 'Summarise the audit', sign: 'No thumb needed', icon: <SyncIcon size={16} />, learned: 'Findings come first' },
]
const VERSIONS = [
  { v: '1.0', score: 0.46, ships: true },
  { v: '1.1', score: 0.58, ships: true },
  { v: '1.2', score: 0.72, ships: true },
  { v: '1.3', score: 0.64, ships: false },
  { v: '1.4', score: 0.9, ships: true },
]
/** Beats for one dialogue: said, judged, learned, tuning, tested, in use. */
const ROUND = 6
const EXAMPLE_DOTS = 72
const DOTS_A_ROUND = 11

function Learning({ on, beat: now }: { on: boolean; beat: number }) {
  const beat = useHeld(on, now)
  const round = Math.min(DIALOGUES.length - 1, Math.floor(beat / ROUND))
  const phase = Math.min(ROUND - 1, beat - round * ROUND)
  const { ask, sign, icon, learned } = DIALOGUES[round]
  const examples = EXAMPLE_DOTS - DOTS_A_ROUND * (DIALOGUES.length - round - (phase >= 2 ? 1 : 0))
  const tested = round + (phase >= 4 ? 1 : 0)
  const inUse = VERSIONS.filter((x, i) => x.ships && i <= tested).at(-1)
  const next = VERSIONS[round + 1]
  return (
    <div className={on ? 'ps-learn is-on' : 'ps-learn'}>
      <div className="ps-learn-part">
        <b>Every conversation</b>
        <div key={round} className="ps-dialogue">
          <span>{ask}</span>
          <i className={phase >= 1 ? 'is-on' : ''}>{icon} {sign}</i>
        </div>
      </div>
      <span className={phase >= 2 ? 'ps-flow is-on' : 'ps-flow'} />
      <div className="ps-learn-part">
        <b>Your dataset grows</b>
        <div className="ps-learn-dots">
          {Array.from({ length: EXAMPLE_DOTS }, (_, i) => (
            <i key={i} className={i >= examples ? '' : i >= examples - DOTS_A_ROUND && phase >= 2 ? 'is-new' : 'is-in'} />
          ))}
        </div>
        <small className={phase >= 2 ? 'is-on' : ''}>{learned}</small>
      </div>
      <span className={phase >= 3 ? 'ps-flow is-on' : 'ps-flow'} />
      <div className="ps-learn-part">
        <b>Your model improves</b>
        <div className="ps-versions">
          {VERSIONS.map((x, i) => (
            <span key={x.v} className={`${i <= tested ? 'is-in' : ''}${x === inUse ? ' is-best' : ''}`}>
              <i style={{ transform: `scaleY(${i <= tested ? x.score : 0.04})` }} />
              {x.v}
            </span>
          ))}
        </div>
        <small className={phase >= 3 ? 'is-on' : ''}>
          {phase < 4 ? `Tuning ${next.v}` : next.ships ? `${next.v} is better, so it ships` : `${next.v} is no better, so it stays out`}
        </small>
      </div>
    </div>
  )
}

export function FactoryStage({ scene, beat }: DrawingProps) {
  // Tuning: the base model's score, then a better one in four goes.
  const tuning = useHeld(scene === 2, beat)
  const passed = scene < 2 ? 0 : tuning < 2 ? base : Math.round(base + (tuned - base) * Math.min(1, (tuning - 2) / 8))
  return (
    <>
      <div className={scene === 0 ? 'ps-examples is-on' : 'ps-examples'}>
        {EXAMPLES.map(({ q, kept }, i) => {
          const scored = scene > 0 || beat > i
          return (
            <span key={q} className={scored ? (kept ? 'is-kept' : 'is-dropped') : ''}>
              {q}
              <i>{kept ? <CheckIcon size={16} /> : <XIcon size={16} />}</i>
            </span>
          )
        })}
      </div>
      <div className={scene === 1 || scene === 2 ? 'ps-test is-on' : 'ps-test'}>
        <div className="ps-score">
          <span className={scene === 1 ? 'is-on' : ''}>
            <LockIcon size={32} /> <b>{total}</b> scenarios
          </span>
          <span className={scene === 2 ? 'is-on' : ''}>
            <b>{passed || base}</b> of {total} passed
          </span>
        </div>
        <div className="ps-dots">
          {RANK.map((rank, i) => (
            <i key={i} className={rank < passed ? (rank < base ? 'is-base' : 'is-tuned') : ''} />
          ))}
        </div>
      </div>
      <div className={scene === 4 ? 'ps-yours is-on' : 'ps-yours'}>
        {YOURS.map((y, i) => (
          <span key={y.name} className={scene === 4 && beat >= i * 2 ? 'is-on' : ''}>
            {y.icon}
            {y.name}
          </span>
        ))}
      </div>
      <Learning on={scene === 3} beat={beat} />
    </>
  )
}
