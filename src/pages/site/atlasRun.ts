/* ── What Atlas draws: tasks, and how each one came to be ──────────
 *
 * Not a flowchart. Time runs to the right, and every point is something
 * that happened: what started a task, what changed it, who decided, how it
 * ended. Nothing is drawn before it happens. Two maps: the company's tasks,
 * and the whole story of one of them. Data and the course of time only;
 * AtlasMap.tsx draws them, for the Atlas page's stage and the home page's
 * platform scene. All made up.
 */

/** `off` has not happened, `plan` is proposed, `dropped` is a way that was given up. */
export type EventState = 'off' | 'run' | 'wait' | 'done' | 'plan' | 'dropped'
export type EventKind = 'mail' | 'rule' | 'alarm' | 'agent' | 'person' | 'result'
export type TaskEvent = { name: string; kind: EventKind; x: number; y: number; note?: string }
export type Link = [from: string, to: string]
export type States = Record<string, EventState>

const [A, B, C] = [50, 135, 220]

/* ── The company: three things happen, and work grows out of them ── */

export const EVENTS: TaskEvent[] = [
  { name: 'Client email', kind: 'mail', x: 110, y: A },
  { name: 'Contract draft', kind: 'agent', x: 305, y: A },
  { name: 'New terms', kind: 'agent', x: 500, y: A },
  { name: 'Anna decides', kind: 'person', x: 695, y: A },
  { name: 'Signed', kind: 'result', x: 890, y: A },
  { name: 'New rule', kind: 'rule', x: 110, y: B },
  { name: 'Policy approved', kind: 'person', x: 305, y: B },
  { name: 'Refund asked', kind: 'agent', x: 500, y: B },
  { name: 'Tom decides', kind: 'person', x: 695, y: B },
  { name: 'Refund paid', kind: 'result', x: 890, y: B },
  { name: 'Late delivery', kind: 'alarm', x: 110, y: C },
  { name: 'Supplier called', kind: 'agent', x: 305, y: C },
  { name: 'New date', kind: 'agent', x: 500, y: C },
  { name: 'Client told', kind: 'agent', x: 695, y: C },
  { name: 'Plan changed', kind: 'result', x: 890, y: C },
]

/** The day behind it, so that a glance says this is time and not a plan. The story below tells the same day. */
export const HOURS = ['09:00', '10:00', '11:00', '14:00', '16:00'].map((name, i) => ({ name, x: 110 + i * 195 }))

/** What led to what. A rule changes a contract; one late delivery becomes two tasks. */
export const LINKS: Link[] = [
  ['Client email', 'Contract draft'], ['Contract draft', 'New terms'], ['New terms', 'Anna decides'], ['Anna decides', 'Signed'],
  ['New rule', 'Policy approved'], ['Policy approved', 'New terms'],
  ['Late delivery', 'Supplier called'], ['Supplier called', 'New date'], ['New date', 'Client told'], ['Client told', 'Plan changed'],
  ['Supplier called', 'Refund asked'], ['Refund asked', 'Tom decides'], ['Tom decides', 'Refund paid'],
]

/** The order in which it all happens. What starts a task comes first. */
export const ORDER = [
  'Client email', 'New rule', 'Late delivery',
  'Contract draft', 'Policy approved', 'New terms', 'Supplier called', 'Refund asked', 'New date',
  'Anna decides', 'Client told', 'Tom decides', 'Signed', 'Refund paid', 'Plan changed',
]
/** How many of them start something. */
export const STARTS = 3

/** The company after `n` things have happened. The last is happening now, and a person's turn lasts until something follows from it. */
export function happened(n: number): States {
  const seen = ORDER.slice(0, Math.max(0, n))
  return Object.fromEntries(
    EVENTS.map(({ name, kind }) => {
      if (!seen.includes(name)) return [name, 'off']
      const followed = LINKS.some(([from, to]) => from === name && seen.includes(to))
      if (kind === 'person') return [name, followed ? 'done' : 'wait']
      return [name, name === seen[seen.length - 1] && n <= ORDER.length ? 'run' : 'done']
    }),
  )
}

/** Kinds of work that keep coming become a way of working: the late delivery, here. */
export const PATTERN = ['Late delivery', 'Supplier called', 'New date', 'Client told', 'Plan changed']

/* ── One task: where it started, how it changed, how it ended ── */

export const STORY: TaskEvent[] = [
  { name: 'Client email', kind: 'mail', x: 90, y: B, note: '09:00' },
  { name: 'Draft 1', kind: 'agent', x: 250, y: B, note: 'Agent, 10:00' },
  { name: 'New policy', kind: 'rule', x: 250, y: A, note: 'Tom, 10:00' },
  { name: 'Old terms', kind: 'agent', x: 420, y: C, note: 'Dropped, 11:00' },
  { name: 'Draft 2', kind: 'agent', x: 420, y: B, note: 'Agent, 11:00' },
  { name: 'One change', kind: 'person', x: 580, y: B, note: 'Anna, 14:00' },
  { name: 'Draft 3', kind: 'agent', x: 740, y: B, note: 'Agent, 14:10' },
  { name: 'Signed', kind: 'result', x: 900, y: B, note: 'Client, 16:00' },
]

export const STORY_LINKS: Link[] = [
  ['Client email', 'Draft 1'], ['Draft 1', 'Old terms'], ['Draft 1', 'Draft 2'], ['New policy', 'Draft 2'],
  ['Draft 2', 'One change'], ['One change', 'Draft 3'], ['Draft 3', 'Signed'],
]

/** The first `n` things in the task's story. */
export function told(n: number): States {
  return Object.fromEntries(STORY.map(({ name }, i) => [name, i >= n ? 'off' : name === 'Old terms' ? 'dropped' : 'done']))
}
