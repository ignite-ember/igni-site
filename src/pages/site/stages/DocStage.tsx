import { CheckCircleFillIcon, CheckIcon, EyeIcon, LinkIcon, SyncIcon } from '@primer/octicons-react'
import type { DrawingProps } from './ProductStage'

/* DocChain: a record's versions, what is built on it, who approves it and
 * who may open it. Made-up records and people. */

const VERSIONS = [
  { v: 'v4', by: 'Maria', what: 'Exit plan added', hash: '7c1e' },
  { v: 'v3', by: 'igni, for Jan', what: 'Two suppliers added', hash: 'b04a' },
  { v: 'v2', by: 'The intake app', what: 'Owner changed', hash: '51d9' },
  { v: 'v1', by: 'Maria', what: 'First draft', hash: '9f2c' },
]

const CARD = { w: 196, h: 58 }
/** Each record, and how many steps it is from the one that changes. */
const RECORDS = [
  { name: 'Supplier contract', x: 24, y: 86, step: -1 },
  { name: 'DORA, Article 28', x: 24, y: 196, step: 0 },
  { name: 'Interview notes', x: 24, y: 306, step: -1 },
  { name: 'Supplier policy', x: 276, y: 196, step: 1 },
  { name: 'Risk register', x: 528, y: 86, step: 2 },
  { name: 'Exit plan', x: 528, y: 196, step: 2 },
  { name: 'Control test', x: 528, y: 306, step: 2 },
  { name: 'Audit report', x: 780, y: 141, step: 3 },
  { name: 'Board paper', x: 780, y: 251, step: 3 },
]
const LINKS: [number, number][] = [[0, 3], [1, 3], [2, 3], [3, 4], [3, 5], [3, 6], [4, 7], [5, 7], [5, 8], [6, 8]]

const READERS = [
  { who: 'Maria, Risk', hidden: [] as number[] },
  { who: 'Jan, Procurement', hidden: [2, 4, 7, 8] },
  { who: 'The auditor', hidden: [0, 2, 5, 8] },
]

const path = (a: number, b: number) => {
  const [p, q] = [RECORDS[a], RECORDS[b]]
  const [x1, y1, x2, y2] = [p.x + CARD.w, p.y + CARD.h / 2, q.x, q.y + CARD.h / 2]
  const mid = (x1 + x2) / 2
  return `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`
}

export function DocStage({ scene, beat }: DrawingProps) {
  const reader = READERS[scene === 3 ? Math.min(READERS.length - 1, Math.floor(beat / 5)) : 0]
  const hidden = (i: number) => scene === 3 && reader.hidden.includes(i)
  // Scene 1: what changed reaches one step further each beat and a half.
  // Scene 2: the policy is approved, and what follows from it is caught up.
  const stale = (step: number) => step > 0 && ((scene === 1 && beat >= 2 + step * 2) || (scene === 2 && beat < 5 + step * 2))
  const changed = (step: number) => step === 0 && ((scene === 1 && beat >= 2) || scene === 2)
  // On a phone the view follows the change from column to column.
  const pan = scene === 1 ? (beat < 4 ? 15.75 : beat < 8 ? 0 : -14.5) : 0
  return (
    <>
      <ol className={scene === 0 ? 'ps-chain is-on' : 'ps-chain'}>
        {VERSIONS.map((r, i) => {
          const order = VERSIONS.length - 1 - i
          return (
            <li key={r.v} className={scene > 0 || beat >= order * 2 + 1 ? 'is-in' : ''}>
              <b>{r.v}</b>
              <span>
                {r.what}
                <small>{r.by}</small>
              </span>
              <code>
                {i < VERSIONS.length - 1 && <LinkIcon size={12} />} {r.hash}
              </code>
            </li>
          )
        })}
      </ol>
      <svg className={scene > 0 ? 'ps-records is-on' : 'ps-records'} viewBox="0 0 1000 440" preserveAspectRatio="xMidYMid slice">
        <g className="ps-pan" style={{ '--pan': `${pan}rem` } as React.CSSProperties}>
          {LINKS.map(([a, b]) => (
            <path
              key={`${a}-${b}`}
              d={path(a, b)}
              className={`${stale(RECORDS[b].step) && RECORDS[a].step >= 0 ? 'is-lit' : ''}${hidden(a) || hidden(b) ? ' is-gone' : ''}`}
            />
          ))}
          {RECORDS.map((r, i) => (
            <g key={r.name} transform={`translate(${r.x} ${r.y})`}>
              <g className={`ps-record${changed(r.step) ? ' is-changed' : ''}${stale(r.step) ? ' is-stale' : ''}${hidden(i) ? ' is-gone' : ''}`}>
                <rect width={CARD.w} height={CARD.h} rx="14" />
                <text x="18" y="26">{r.name}</text>
                <text x="18" y="44" className="ps-state">
                  {changed(r.step) ? 'New version' : stale(r.step) ? 'Out of date' : 'Up to date'}
                </text>
              </g>
            </g>
          ))}
        </g>
      </svg>
      <div className="ps-chips">
        <span className={scene === 1 && beat >= 8 ? 'ps-chip is-on' : 'ps-chip'}>
          <SyncIcon size={16} /> Six owners know what to review
        </span>
        <span className={scene === 2 ? 'ps-chip is-on' : 'ps-chip'}>
          Supplier policy
          {['Legal', 'Risk'].map((who, i) => (
            <i key={who} className={beat >= 2 + i * 2 ? 'is-on' : ''}>
              {beat >= 2 + i * 2 ? <CheckCircleFillIcon size={16} /> : <CheckIcon size={16} />} {who}
            </i>
          ))}
        </span>
        {READERS.map((r) => (
          <span key={r.who} className={scene === 3 && r === reader ? 'ps-chip is-on' : 'ps-chip'}>
            <EyeIcon size={16} /> {r.who}
          </span>
        ))}
      </div>
    </>
  )
}
