/* ── The code graph CodeIndex's drawing moves through ─────────────
 *
 * An illustration: made-up functions, strewn at random from a fixed seed,
 * so every visit draws the same graph. Lines are curved and follow the
 * scatter. Keep it so: a regular layout, with hubs joined by straight
 * lines, falls into shapes and symbols nobody meant.
 */

export type Node = { x: number; y: number; r: number; name?: string }
export type Edge = { a: number; b: number; d: string }

/** The ones a view names, placed by hand so their names have room. */
const NAMED: Node[] = [
  { x: 74, y: 97, r: 5.5, name: 'send_webhook' },
  { x: 47, y: 66, r: 3.8, name: 'retry_payment' },
  { x: 91, y: 133, r: 3.4, name: 'nightly_job' },
  { x: 33, y: 112, r: 3.2, name: 'on_refund' },
  { x: 152, y: 71, r: 5, name: 'parse_claim' },
  { x: 199, y: 122, r: 4.6, name: 'run_shell' },
  { x: 139, y: 118, r: 5, name: 'price_quote' },
]
export const [SEND, RETRY, NIGHTLY, REFUND, PARSE, SHELL, QUOTE] = NAMED.map((_, i) => i)

function random(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 0 to n - 1 in an order with no pattern to the eye, the same on every visit. */
export function shuffled(n: number, seed: number): number[] {
  const next = random(seed)
  const list = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export type Graph = { nodes: Node[]; edges: Edge[] }

/** Scatters `count` functions around the named ones and joins them. `calls`
 * are the links a view talks about: they are always there. */
export function buildGraph({ named, calls, seed, count, apart, reach, box, names }: {
  named: Node[]
  calls: [number, number][]
  seed: number
  count: number
  /** The least room between two. */
  apart: number
  /** The longest of the extra links. */
  reach: number
  box: { x: number; y: number; w: number; h: number; r: number }
  /** The room to the right of each named one that its name needs. */
  names?: { w: number; h: number }
}): Graph {
  const next = random(seed)
  const nodes = [...named]
  const far = (a: Node, b: Node) => Math.hypot(a.x - b.x, a.y - b.y)
  const underName = (n: Node) => !!names && named.some((m) => n.x > m.x && n.x < m.x + names.w && Math.abs(n.y - m.y) < names.h)
  for (let tries = 0; nodes.length < count && tries < 4000; tries++) {
    const n = { x: box.x + next() * box.w, y: box.y + next() * box.h, r: box.r + next() * box.r * 1.0556 }
    if (!underName(n) && nodes.every((m) => far(m, n) > apart)) nodes.push(n)
  }

  const pairs: [number, number][] = [...calls]
  const degree = nodes.map((_, i) => pairs.filter((p) => p.includes(i)).length)
  const join = (a: number, b: number) => {
    pairs.push([a, b])
    degree[a]++
    degree[b]++
  }
  // Everything hangs together by its shortest links (Prim), and a few more
  // close the odd loop.
  const inside = new Set(calls.flat())
  while (inside.size < nodes.length) {
    let best: [number, number, number] = [0, 0, Infinity]
    for (const a of inside)
      nodes.forEach((n, b) => {
        const d = inside.has(b) || degree[a] > 4 ? Infinity : far(nodes[a], n)
        if (d < best[2]) best = [a, b, d]
      })
    join(best[0], best[1])
    inside.add(best[1])
  }
  nodes.forEach((n, a) =>
    nodes.forEach((m, b) => {
      if (b <= a || far(n, m) > reach || degree[a] > 3 || degree[b] > 3 || next() > 0.3) return
      if (!pairs.some((p) => p.includes(a) && p.includes(b))) join(a, b)
    }),
  )

  const edges = pairs.map(([a, b]): Edge => {
    const [p, q] = [nodes[a], nodes[b]]
    const bend = (next() < 0.5 ? -1 : 1) * (0.14 + next() * 0.16)
    const cx = (p.x + q.x) / 2 - (q.y - p.y) * bend
    const cy = (p.y + q.y) / 2 + (q.x - p.x) * bend
    const at = (v: number) => v.toFixed(1)
    return { a, b, d: `M${at(p.x)} ${at(p.y)}Q${at(cx)} ${at(cy)} ${at(q.x)} ${at(q.y)}` }
  })
  return { nodes, edges }
}

export const GRAPH = buildGraph({
  named: NAMED,
  calls: [[SEND, RETRY], [SEND, NIGHTLY], [SEND, REFUND]],
  seed: 11,
  count: 38,
  apart: 19,
  reach: 34,
  box: { x: 8, y: 40, w: 234, h: 122, r: 1.8 },
})

/** How many calls away every node is from `start`, and the way back to it. */
function walk(start: number, graph: Graph) {
  const hops = graph.nodes.map(() => Infinity)
  const back = graph.nodes.map(() => -1)
  hops[start] = 0
  const queue = [start]
  while (queue.length) {
    const at = queue.shift()!
    for (const { a, b } of graph.edges) {
      const next = a === at ? b : b === at ? a : -1
      if (next >= 0 && hops[next] === Infinity) {
        hops[next] = hops[at] + 1
        back[next] = at
        queue.push(next)
      }
    }
  }
  return { hops, back }
}

export const hopsFrom = (start: number, graph = GRAPH) => walk(start, graph).hops

/** The shortest way from one node to another, both included. */
export function pathTo(from: number, to: number): number[] {
  const { back } = walk(to, GRAPH)
  const path = [from]
  while (path[path.length - 1] !== to) path.push(back[path[path.length - 1]])
  return path
}
