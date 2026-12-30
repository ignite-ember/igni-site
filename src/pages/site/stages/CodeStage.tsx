import { AlertIcon, GitPullRequestIcon, SearchIcon, TasklistIcon } from '@primer/octicons-react'
import { buildGraph, hopsFrom, type Node } from '../codeGraph'
import { CODE_EVAL } from '../siteData'
import { Card, Row } from './Card'
import type { DrawingProps } from './ProductStage'
import { useHeld } from './useHeld'

/* CodeIndex: why it is better than searching text, then a codebase read into
 * a graph, asked, reviewed and planned against. The functions and files are
 * made up; the scores and tokens of the race are measured (CODE_EVAL). */

const W = 1440
const H = 440

const NAMED: Node[] = [
  { x: 640, y: 262, r: 13, name: 'send_webhook' },
  { x: 548, y: 172, r: 9, name: 'retry_payment' },
  { x: 742, y: 352, r: 8, name: 'nightly_job' },
  { x: 520, y: 340, r: 8, name: 'on_refund' },
]
const [SEND, RETRY, NIGHTLY, REFUND] = NAMED.map((_, i) => i)

const GRAPH = buildGraph({
  named: NAMED,
  calls: [[SEND, RETRY], [SEND, NIGHTLY], [SEND, REFUND]],
  seed: 29,
  count: 235,
  apart: 58,
  reach: 100,
  box: { x: -290, y: -80, w: 1800, h: 610, r: 4 },
  names: { w: 150, h: 22 },
})
const HOPS = hopsFrom(REFUND, GRAPH)

type View = { x: number; y: number; z: number; lit: Map<number, number>; names: number[]; focus?: number }

const VIEWS: View[] = [
  { x: 600, y: 225, z: 0.86, lit: new Map(), names: [] },
  { x: 635, y: 262, z: 1.34, lit: new Map([[SEND, 1], [RETRY, 3], [NIGHTLY, 4], [REFUND, 5]]), names: [SEND, RETRY, NIGHTLY, REFUND], focus: SEND },
  { x: 540, y: 285, z: 1.12, lit: new Map(HOPS.flatMap((h, i) => (h <= 3 ? [[i, 1 + h * 2] as [number, number]] : []))), names: [REFUND, SEND], focus: REFUND },
  { x: 650, y: 262, z: 1.3, lit: new Map([[RETRY, 2], [SEND, 4], [NIGHTLY, 6]]), names: [RETRY, SEND, NIGHTLY] },
]

/** What a text search brings back: every line with the word, alike. */
const HITS = [
  'CHANGELOG.md:212  send_webhook now logs',
  'docs/events.md:40  call send_webhook()',
  'payments/retry.py:88  send_webhook(e)',
  'tests/test_hooks.py:17  send_webhook',
  'webhooks/send.py:9  def send_webhook(',
  'old/hooks.py:301  # send_webhook v1',
  'jobs/nightly.py:31  send_webhook(day)',
  'admin/help.html:77  send_webhook',
]
const CALLERS = [SEND, RETRY, NIGHTLY, REFUND]
/** Both spend at the same pace, in thousands of tokens a beat. */
const SPEND = 36

function Racer({ kind, name, tool, beat, children }: { kind: 'grep' | 'index'; name: string; tool: string; beat: number; children: React.ReactNode }) {
  const { right, tokens } = CODE_EVAL[kind]
  const spent = Math.min(tokens, beat * SPEND)
  return (
    <div className={`ps-racer ps-racer--${kind}`}>
      <div className="ps-racer-head">
        <b>{name}</b> <span>{tool}</span>
      </div>
      <div className="ps-racer-art">{children}</div>
      <div className="ps-racer-tokens">
        <b>{spent}k</b> tokens an answer
        <span className="ps-meter"><i style={{ transform: `scaleX(${spent / CODE_EVAL.grep.tokens})` }} /></span>
      </div>
      <div className={spent === tokens ? 'ps-racer-score is-on' : 'ps-racer-score'}>
        <b>{right}%</b> right
      </div>
    </div>
  )
}

function Race({ on, beat: now }: { on: boolean; beat: number }) {
  const beat = useHeld(on, now)
  return (
    <div className={on ? 'ps-race is-on' : 'ps-race'}>
      <Racer kind="grep" name="Text search" tool="ripgrep" beat={beat}>
        <ul>
          {HITS.map((hit, i) => (
            <li key={hit} className={beat > i * 1.5 ? 'is-on' : ''}>{hit}</li>
          ))}
        </ul>
      </Racer>
      <Racer kind="index" name="CodeIndex" tool="the graph" beat={beat}>
        <svg className="ps-graph" viewBox="420 130 480 270">
          <g className="ps-camera ps-camera--still">
            {GRAPH.edges.map(({ a, b, d }) => {
              const [i, j] = [CALLERS.indexOf(a), CALLERS.indexOf(b)]
              return <path key={d} d={d} className={i >= 0 && j >= 0 && beat > Math.max(i, j) ? 'is-read is-lit' : 'is-read'} />
            })}
            {GRAPH.nodes.map((n, id) => (
              <circle key={id} cx={n.x} cy={n.y} r={n.r} className={CALLERS.includes(id) && beat > CALLERS.indexOf(id) ? 'is-read is-lit' : 'is-read'} />
            ))}
            {NAMED.map((n, id) => (
              <text key={id} x={n.x + n.r + 7} y={n.y + 5} className={beat > CALLERS.indexOf(id) ? 'is-on' : ''}>{n.name}</text>
            ))}
          </g>
        </svg>
      </Racer>
    </div>
  )
}

export function CodeStage({ scene: shown, beat }: DrawingProps) {
  // The race comes first; the graph behind it waits, not yet read.
  const scene = Math.max(0, shown - 1)
  const racing = shown === 0
  const view = VIEWS[scene]
  const lit = (id: number) => beat >= (view.lit.get(id) ?? Infinity)
  // Indexing runs out from the middle of the first view.
  const read = !racing && (scene > 0 || beat > 0)
  const wait = (n: { x: number; y: number }) => (scene === 0 && read ? { transitionDelay: `${(Math.hypot(n.x - 600, n.y - 225) / 260).toFixed(2)}s` } : undefined)
  return (
    <>
      <Race on={racing} beat={beat} />
      <svg className={racing ? 'ps-graph is-away' : 'ps-graph'} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <g
          className="ps-camera"
          style={{ '--x': `${W / 2 - view.x * view.z}px`, '--y': `${H / 2 - view.y * view.z}px`, '--z': view.z, '--beside': scene ? 1 : 0 } as React.CSSProperties}
        >
          {GRAPH.edges.map(({ a, b, d }) => (
            <path key={d} d={d} className={`${read ? 'is-read' : ''}${lit(a) && lit(b) ? ' is-lit' : ''}`} style={wait(GRAPH.nodes[a])} />
          ))}
          {GRAPH.nodes.map((n, id) => (
            <circle key={id} cx={n.x} cy={n.y} r={n.r} className={`${read ? 'is-read' : ''}${lit(id) ? ' is-lit' : ''}`} style={wait(n)} />
          ))}
          {NAMED.map((n, id) => (
            <text key={id} x={n.x + n.r + 7} y={n.y + 5} className={view.names.includes(id) && lit(id) ? 'is-on' : ''}>
              {n.name}
            </text>
          ))}
        </g>
      </svg>
      <Card on={scene === 1} head={<><SearchIcon size={16} /> Who calls send_webhook?</>}>
        <Row on={beat >= 3}><code>payments/retry.py:88</code></Row>
        <Row on={beat >= 4}><code>jobs/nightly.py:31</code></Row>
        <Row on={beat >= 5}><code>refunds/handler.py:54</code></Row>
      </Card>
      <Card on={scene === 2} head={<><GitPullRequestIcon size={16} /> Refund retries</>}>
        <Row on={beat >= 3}><b><AlertIcon size={16} /> Error swallowed</b></Row>
        <Row on={beat >= 3}><code>refunds/handler.py:54</code></Row>
        <Row on={beat >= 5}>The new retry catches every exception and returns success. Its callers take that as a completed refund.</Row>
      </Card>
      <Card on={scene === 3} head={<><TasklistIcon size={16} /> Plan: retry with a limit</>}>
        <Row on={beat >= 2}>1. Cap the attempts<code>payments/retry.py</code></Row>
        <Row on={beat >= 4}>2. Raise on the last one<code>webhooks/send.py</code></Row>
        <Row on={beat >= 6}>3. Report what was left<code>jobs/nightly.py</code></Row>
      </Card>
    </>
  )
}
