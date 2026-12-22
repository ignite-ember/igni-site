/* The figures on the AgentCore comparison page. Data only: the page and
 * its figures live beside it in .tsx files.
 *
 * Ported from the comparison written on 2 November 2026, whose AWS facts
 * and list prices were checked against AWS's documentation on 1–2
 * November 2026. Usage figures are assumptions, listed on the page under
 * "Assumptions and sources". Do not edit a number here without redoing
 * the sum it came from: the cost lines are AWS list prices in dollars at
 * €1 = $1.10, and igni's lines are the graduated Fleet licence from
 * siteData.ts (which at 200 people comes to €40k) plus hardware. A test
 * checks that the price list still says what this page assumed.
 */

import { FLEET_PRICES, graduatedPrice } from '../site/siteData'

/** When the AWS side was last checked. Shown on the page; keep it true. */
export const AWS_CHECKED = '1–2 November 2026'
export const WRITTEN = '2 November 2026'

/** The band the 200-person case is priced on: index into BANDS. */
export const BAND_200 = 2

/* ── At a glance ──────────────────────────────────────────────────── */

export type Has = 'full' | 'half' | 'none'

export const HAS_LABEL: Record<Has, string> = {
  full: 'Has it',
  half: 'Partial',
  none: 'No',
}

/** One row per capability. `igniNote` overrides the label for a half. */
export const COVERAGE: { cap: string; aws: Has; igni: Has; igniNote?: string }[] = [
  { cap: 'Agent runtime', aws: 'full', igni: 'full' },
  { cap: 'Persistent per-person workspace', aws: 'half', igni: 'full' },
  { cap: 'Memory service', aws: 'full', igni: 'full' },
  { cap: 'MCP tools', aws: 'full', igni: 'full' },
  { cap: 'REST APIs as MCP tools', aws: 'full', igni: 'half', igniNote: 'Via open source' },
  { cap: 'Identity', aws: 'full', igni: 'full' },
  { cap: 'Policy & network', aws: 'full', igni: 'full' },
  { cap: 'Audit & observability', aws: 'full', igni: 'full' },
  { cap: 'Code execution', aws: 'full', igni: 'full' },
  { cap: 'Web browser', aws: 'full', igni: 'half', igniNote: 'Via open source' },
  { cap: 'Web search', aws: 'full', igni: 'full' },
  { cap: 'Changeable VM profiles', aws: 'half', igni: 'full' },
  { cap: 'Evaluations', aws: 'full', igni: 'full' },
  { cap: 'Models', aws: 'full', igni: 'full' },
  { cap: 'Coding assistant', aws: 'half', igni: 'full' },
  { cap: 'End-user app (UI)', aws: 'none', igni: 'full' },
  { cap: 'Extensions with UI', aws: 'half', igni: 'full' },
  { cap: 'On-prem / air-gapped', aws: 'none', igni: 'full' },
  { cap: 'Fixed price', aws: 'none', igni: 'full' },
  { cap: 'Certification & assurance', aws: 'full', igni: 'half', igniNote: 'Software, not a service: CRA evidence in build' },
]

export function countFull(side: 'aws' | 'igni'): number {
  return COVERAGE.filter((r) => r[side] === 'full').length
}

/* ── Hardware: bought once ──────────────────────────────────────── */

/**
 * igni's hardware is bought once, then costs power and support every
 * year. Each part's purchase plus 4 years of running comes to the page's
 * earlier per-year basis (€6.5–7.5k a server-year, €14–18k a GPU-year),
 * so a 4-year total is the same either way: the running figures are that
 * basis less the purchase spread over 4 years.
 */

/** The CPU server, bought: Bytestock's UK listing, checked 7 November 2026, £17,950 ex VAT. */
export const SERVER = {
  name: 'Dell PowerEdge R7625',
  cpus: '2 × AMD EPYC 9474F',
  cores: 96,
  threads: 192,
  ramGb: 256,
  priceGbp: 17_950,
  /** The years the per-year basis spreads a purchase over; plan to replace the server after them. */
  years: 4,
  /** € per server-year, low and high: the purchase over `years`, plus power and support. */
  perYear: [6_500, 7_500] as [number, number],
} as const

/** Euros to the pound, for the server's UK price: £1 = €1.15. */
export const EUR_PER_GBP = 1.15

/** One server's purchase price in euros. */
export const SERVER_EUR = SERVER.priceGbp * EUR_PER_GBP

/** What a server-year is made of, €: the purchase over 4 years, and power and support (low, high). */
export const SERVER_YEAR_PARTS = {
  purchase: SERVER_EUR / SERVER.years,
  running: [SERVER.perYear[0] - SERVER_EUR / SERVER.years, SERVER.perYear[1] - SERVER_EUR / SERVER.years] as [number, number],
}

/**
 * The GPU, bought: a Supermicro ARS-111GL-NHR with one GH200 (72-core
 * Grace, H100 with 96–144 GB, 480 GB LPDDR5X), €42,430 at aiserver.eu,
 * checked 7 November 2026. The listing does not say whether VAT is
 * included. Other listings found the same day ran $34–55k.
 */
export const GPU = {
  name: 'GH200',
  system: 'Supermicro ARS-111GL-NHR',
  priceEur: 42_430,
  years: 4,
  /** € per GPU-year, low and high: the purchase over `years`, plus power and support. */
  perYear: [14_000, 18_000] as [number, number],
} as const

/** Power and support for one GPU, € a year (low, high). */
export const GPU_RUNNING: [number, number] = [GPU.perYear[0] - GPU.priceEur / GPU.years, GPU.perYear[1] - GPU.priceEur / GPU.years]

export type Hardware = { servers: number; gpus: number }

/** A bill whose hardware is bought once, €: the licence, the purchase, and each year after (low, high). */
export type OnceBill = {
  licence: number
  /** Paid once, in the first year. */
  buy: number
  /** Power and support, every year. */
  running: [number, number]
  /** Licence + purchase + running. */
  firstYear: [number, number]
  /** Licence + running. */
  yearAfter: [number, number]
  /** The purchase once, licence and running four times. */
  fourYears: [number, number]
}

export function onceBill(licence: number, h: Hardware): OnceBill {
  const buy = h.servers * SERVER_EUR + h.gpus * GPU.priceEur
  const running: [number, number] = [
    h.servers * SERVER_YEAR_PARTS.running[0] + h.gpus * GPU_RUNNING[0],
    h.servers * SERVER_YEAR_PARTS.running[1] + h.gpus * GPU_RUNNING[1],
  ]
  const span = (f: (run: number) => number): [number, number] => [f(running[0]), f(running[1])]
  return {
    licence,
    buy,
    running,
    firstYear: span((run) => licence + buy + run),
    yearAfter: span((run) => licence + run),
    fourYears: span((run) => 4 * licence + buy + 4 * run),
  }
}

/**
 * The month from which the total paid for igni is below the total paid
 * for AgentCore at `aws` € a year: the purchase over what igni saves a
 * year (the middle of its range). Null if igni saves nothing a year.
 */
export function paybackMonths(bill: OnceBill, aws: number): number | null {
  const saves = aws - (bill.yearAfter[0] + bill.yearAfter[1]) / 2
  return saves > 0 ? Math.max(1, Math.round((bill.buy / saves) * 12)) : null
}

/** A € figure in thousands to one decimal: 113_750 → 113.8. */
export const k1 = (n: number) => Math.round(n / 100) / 10

/* ── Cost for 200 people, € thousand a year ───────────────────────── */

export type Side = 'aws' | 'igni'

/** 200 people: 2 CPU servers and 1 GH200. */
export const HW_200: Hardware = { servers: 2, gpus: 1 }
/** igni with the model: Fleet licence, servers and the GPU. */
export const IGNI_200 = onceBill(graduatedPrice(FLEET_PRICES, 200), HW_200)
/** igni's runtime alone, comparable to AgentCore's: Fleet licence and the CPU servers. */
export const RUNTIME_200 = onceBill(graduatedPrice(FLEET_PRICES, 200), { servers: 2, gpus: 0 })

/** AgentCore with the open-weight model, € thousand a year: committed with discount, and list. */
export const AWS_200: [number, number] = [88, 107]

/** The months from which igni has cost less in total than AgentCore with the open-weight model: at list, and at the committed rate. */
export const PAYBACK_200: [number, number] = [paybackMonths(IGNI_200, AWS_200[1] * 1000)!, paybackMonths(IGNI_200, AWS_200[0] * 1000)!]

const range = (r: [number, number]) => ({ low: k1(r[0]), high: k1(r[1]) })

/** The side-by-side bars: a range, low to high, drawn to the high end. */
export const COST_BARS: { label: string; side: Side; low: number; high: number }[] = [
  { label: 'AgentCore, all services, no model', side: 'aws', low: 52, high: 66 },
  { label: 'AgentCore + open-weight model (Qwen3 32B)', side: 'aws', low: AWS_200[0], high: AWS_200[1] },
  { label: 'AgentCore + Claude Sonnet (frontier model)', side: 'aws', low: 363, high: 413 },
  { label: 'igni: Fleet + servers + 1 GH200, first year (hardware bought)', side: 'igni', ...range(IGNI_200.firstYear) },
  { label: 'igni: Fleet + servers + 1 GH200, each year after', side: 'igni', ...range(IGNI_200.yearAfter) },
]

/** The longest cost bar's share of its track, leaving room for its amount after it. */
export const COST_SCALE = 80

const midK = (r: [number, number]) => k1((r[0] + r[1]) / 2)

/** What each bill is made of: open-weight model, heavy use, middle of each range, € thousand. */
export const BREAKDOWN: { side: Side; name: string; total: number; parts: { label: string; k: number }[] }[] = [
  {
    side: 'aws',
    name: 'AgentCore, every year',
    total: 107,
    parts: [
      { label: 'Runtime', k: 42 },
      { label: 'Services', k: 24 },
      { label: 'Model tokens', k: 40 },
    ],
  },
  {
    side: 'igni',
    name: 'igni + Fleet, first year',
    total: midK(IGNI_200.firstYear),
    parts: [
      { label: 'Licence', k: k1(IGNI_200.licence) },
      { label: 'Servers, bought', k: k1(2 * SERVER_EUR) },
      { label: 'GPU, bought', k: k1(GPU.priceEur) },
      { label: 'Power and support', k: midK(IGNI_200.running) },
    ],
  },
  {
    side: 'igni',
    name: 'igni + Fleet, each year after',
    total: midK(IGNI_200.yearAfter),
    parts: [
      { label: 'Licence', k: k1(IGNI_200.licence) },
      { label: 'Power and support', k: midK(IGNI_200.running) },
    ],
  },
]

/**
 * If the team is a different size: the same heavy per-person workload, but
 * a different number of people — from a 50-person team to a 5,000-person
 * enterprise. The axis is people, but it stands for load: each person's
 * agent, the app agents a Fleet band includes (as many as there are
 * people), and the parallel subagent runs an agent spawns all load the
 * same GPUs, so more apps or more fan-out move along the same curve.
 *
 * AgentCore is at list and scales ~linearly with people (≈€0.52k a person
 * a year: open-weight model, heavy use, one session each). igni is the
 * graduated Fleet licence (siteData.ts: €14k at 50, €40k at 200, €150k at
 * 1,000, the €300k ceiling from 3,000) plus the hardware the load takes:
 * 1 GH200 per ~200 people and a CPU server per ~150, two minimum, bought
 * once (see onceBill).
 *
 * The 200-person row is the measured/modelled anchor (BAND_200, 1 GH200);
 * the rows above 1,000 people scale that sizing linearly and are MODELLED,
 * not measured — the page says so. The table shows every row; the chart
 * (AgentCoreFigures) plots only the rows ≤600, where the lines are still
 * legible side by side.
 */
export const USAGE: { people: number; aws: number; gpus: number; servers: number }[] = [
  { people: 50, aws: 29, gpus: 1, servers: 2 },
  { people: 100, aws: 55, gpus: 1, servers: 2 },
  { people: 200, aws: 107, gpus: 1, servers: 2 },
  { people: 300, aws: 159, gpus: 2, servers: 2 },
  { people: 400, aws: 211, gpus: 2, servers: 3 },
  { people: 500, aws: 263, gpus: 3, servers: 4 },
  { people: 600, aws: 315, gpus: 3, servers: 4 },
  { people: 1000, aws: 523, gpus: 5, servers: 7 },
  { people: 2000, aws: 1043, gpus: 10, servers: 14 },
  { people: 5000, aws: 2603, gpus: 25, servers: 34 },
]

/** igni's bill for a USAGE row: the graduated licence at its headcount plus its hardware, bought once. */
export const usageBill = (u: (typeof USAGE)[number]) => onceBill(graduatedPrice(FLEET_PRICES, u.people), u)

/* ── Speed ────────────────────────────────────────────────────────── */

/**
 * How long a person waits for their agent after it has been idle, in
 * milliseconds, drawn to `ms` (the upper end of a range). Fleet: measured
 * p50 on a bare-metal GCP server (C3, 100-300 agents); a new app's VM is
 * started and paused when the app is created, so its first wake is a paused
 * one. AgentCore: AWS's published P75
 * cold start, once the idle timeout has ended the session.
 */
export const WAKE: { label: string; side: Side; ms: number; shown: string }[] = [
  { label: 'Fleet: new app (pre-started)', side: 'igni', ms: 33, shown: '~30 ms' },
  { label: 'Fleet: back within 10 minutes', side: 'igni', ms: 33, shown: '~27–33 ms' },
  { label: 'Fleet: back after a long idle', side: 'igni', ms: 40, shown: '~36–40 ms' },
  { label: 'Fleet: from a snapshot', side: 'igni', ms: 148, shown: '~142–148 ms' },
  { label: 'Fleet: from cold', side: 'igni', ms: 141, shown: '~135–141 ms' },
  { label: 'AgentCore: after its idle timeout', side: 'aws', ms: 2000, shown: '~2 s (P75, AWS)' },
]

export const WAKE_MAX_MS = 2000

/* ── Cost by usage ────────────────────────────────────────────────
 *
 * The 200-person case above prices a person; this prices use. One agent
 * session is modelled as a 15-minute cycle in which it works for W
 * seconds and waits for the rest. Both bills are computed from the
 * inputs below, nothing else: the page's calculator and its three worked
 * cases call these same functions, and the test checks the worked cases
 * against the figures the page prints.
 *
 * AgentCore: runtime v2 at us-east-1 list, re-checked on the pricing
 * page on 7 November 2026. Fleet: the graduated licence from the price
 * list plus the servers the load takes. Model tokens are left out on
 * both sides. Both are in euros: AWS's dollar list prices are converted
 * at USD_PER_EUR, the rate the rest of the page uses.
 */

/** Dollars to the euro, as everywhere on this page: €1 = $1.10. */
export const USD_PER_EUR = 1.1

/** When the usage section's AWS prices and server listing were checked. */
export const USAGE_CHECKED = '7 November 2026'

/** AgentCore Runtime v2, list, us-east-1: the pricing page and the LifecycleConfiguration API reference. */
export const AC_RUNTIME = {
  /** $ per vCPU-hour, consumption. Not billed while the agent waits on I/O. */
  vcpuHour: 0.1276,
  /** $ per GB-hour, consumption. */
  gbHour: 0.0169,
  /** Idle memory is reclaimed after this many seconds. */
  reclaimS: 120,
  /** The 128 MB minimum memory billed, in GB. */
  floorGb: 0.125,
  /** maxLifetime: a session ends after 8 hours at most (28,800 s). */
  maxLifetimeH: 8,
  /** Default idle timeout (idleRuntimeSessionTimeout), s. */
  idleTimeoutS: 900,
} as const

/** The share of each server sizing may use: the rest is headroom. */
export const HEADROOM = { ram: 0.85, threads: 0.7 } as const

/** Host RAM a paused Fleet agent holds, GB: the median of the measured 190–240 MiB. */
export const PAUSED_GB = 0.23

/** The cycle the model is written in, in seconds. */
export const CYCLE_S = 900

export type Schedule = 'always' | 'working'

/** Hours a year the agents run: all day, or 8 h a day on ~21 days a month. */
export const SCHEDULE_HOURS: Record<Schedule, number> = {
  always: 24 * 365,
  working: 8 * 21 * 12,
}

export type UsageInputs = {
  /** Sessions N: agents, one per person or app. */
  sessions: number
  /** Seconds of work W in each 15-minute cycle, 0–900. */
  workS: number
  /** vCPU C per agent. */
  vcpu: number
  /** CPU busy fraction B while working, 0–1. */
  busy: number
  /** GB M held while working. */
  memGb: number
  schedule: Schedule
}

export type AgentCoreYear = {
  /** € a year for CPU. */
  cpu: number
  /** € a year for memory while the agent works. */
  memWorking: number
  /** € a year for memory while it waits: 120 s at full size, then the 128 MB floor. */
  memIdle: number
  total: number
  /** The share of the bill paid while the agent is idle, 0–1. */
  idleShare: number
}

/** AgentCore's runtime bill for a year, in euros: the dollar list prices at USD_PER_EUR. */
export function agentCoreYear(i: UsageInputs): AgentCoreYear {
  const w = Math.min(Math.max(i.workS, 0), CYCLE_S)
  const cycles = (SCHEDULE_HOURS[i.schedule] * 3600) / CYCLE_S
  const idle = CYCLE_S - w
  const vcpuS = w * i.vcpu * i.busy
  const gbSWorking = i.memGb * w
  const gbSIdle = i.memGb * Math.min(AC_RUNTIME.reclaimS, idle) + AC_RUNTIME.floorGb * Math.max(0, idle - AC_RUNTIME.reclaimS)
  const perYear = (unitS: number, rateUsd: number) => ((unitS / 3600) * rateUsd * cycles * i.sessions) / USD_PER_EUR
  const cpu = perYear(vcpuS, AC_RUNTIME.vcpuHour)
  const memWorking = perYear(gbSWorking, AC_RUNTIME.gbHour)
  const memIdle = perYear(gbSIdle, AC_RUNTIME.gbHour)
  const total = cpu + memWorking + memIdle
  return { cpu, memWorking, memIdle, total, idleShare: total > 0 ? memIdle / total : 0 }
}

export type FleetYear = {
  /** € a year: the graduated Fleet licence for `sessions` people. */
  licence: number
  /** Agents working at once, A = N·W/900. */
  active: number
  /** GB of RAM the agents need at once. */
  ramGb: number
  /** Threads busy at once. */
  busyThreads: number
  /** Servers RAM alone needs, at its headroom. */
  byRam: number
  /** Servers the busy threads alone need, at their headroom. */
  byThreads: number
  /** Servers to buy: the larger of the two, plus one spare. */
  servers: number
  /** € paid once, in the first year, to buy the servers. */
  serverBuy: number
  /** € a year to run the servers: power and support, low and high. */
  running: [number, number]
  /** € in the first year: licence + servers bought + running, low and high. */
  firstYear: [number, number]
  /** € each year after the first: licence + running, low and high. */
  yearAfter: [number, number]
  /** € over 4 years: the servers once, licence and running four times, low and high. */
  fourYears: [number, number]
}

/** Fleet's bill in euros: the servers are bought once (unless `serversOwned`), then each year is the licence and running them. The schedule does not change it: servers are sized for the working peak and owned all year. */
export function fleetYear(i: UsageInputs, serversOwned = false): FleetYear {
  const w = Math.min(Math.max(i.workS, 0), CYCLE_S)
  const licence = graduatedPrice(FLEET_PRICES, i.sessions)
  const active = (i.sessions * w) / CYCLE_S
  const ramGb = active * i.memGb + (i.sessions - active) * PAUSED_GB
  const busyThreads = active * i.vcpu * i.busy
  // Rounded to a millionth before the ceiling, so a float such as
  // 2.0000000001 does not buy a server.
  const fit = (need: number, per: number) => Math.ceil(Math.round((need / per) * 1e6) / 1e6)
  const byRam = fit(ramGb, SERVER.ramGb * HEADROOM.ram)
  const byThreads = fit(busyThreads, SERVER.threads * HEADROOM.threads)
  const servers = Math.max(byRam, byThreads, 1) + 1
  // Servers the customer already has cost nothing to buy, only to run.
  const serverBuy = serversOwned ? 0 : servers * SERVER_EUR
  const running: [number, number] = [servers * SERVER_YEAR_PARTS.running[0], servers * SERVER_YEAR_PARTS.running[1]]
  const span = (f: (run: number) => number): [number, number] => [f(running[0]), f(running[1])]
  return {
    licence,
    active,
    ramGb,
    busyThreads,
    byRam,
    byThreads,
    servers,
    serverBuy,
    running,
    firstYear: span((run) => licence + serverBuy + run),
    yearAfter: span((run) => licence + run),
    fourYears: span((run) => 4 * licence + serverBuy + 4 * run),
  }
}

/** The unit a usage-section amount is printed in: millions from €1M up, else thousands. */
const unitOf = (n: number): [number, string] => (Math.abs(n) >= 1_000_000 ? [1_000_000, 'M'] : [1000, 'k'])
const short = (n: number, div: number) =>
  (n / div).toLocaleString('en-US', { maximumFractionDigits: div === 1000 ? 1 : 2 })
/** "€66k", "€85.5k", "€1.2M": a euro figure as the usage section prints it. */
export const eurShort = (n: number) => {
  const [div, unit] = unitOf(n)
  return `€${short(n, div)}${unit}`
}
/** "€85.5–88.5k", "€1.05–1.2M": a euro range, both ends in the unit of the higher. */
export const eurRangeShort = ([lo, hi]: [number, number]) => {
  const [div, unit] = unitOf(hi)
  return `€${short(lo, div)}–${short(hi, div)}${unit}`
}
/** "4 min 30 s", "45 s", "15 min". */
export const duration = (s: number) => {
  const m = Math.floor(s / 60)
  const r = s % 60
  if (m === 0) return `${r} s`
  return r === 0 ? `${m} min` : `${m} min ${r} s`
}

/** The worked cases' shared inputs: 1,000 sessions, 2 vCPU busy 30%, 2 GB, all day. */
export const WORKED_BASE: Omit<UsageInputs, 'workS'> = { sessions: 1000, vcpu: 2, busy: 0.3, memGb: 2, schedule: 'always' }

/**
 * The three worked cases as the page states them, worked by hand from the
 * functions above, in € thousand on both sides.
 * The test recomputes them; edit only together with the functions.
 */
export const WORKED: {
  workS: number
  label: string
  aws: number
  awsIdle: number
  idlePct: number
  servers: number
  /** igni's first year, with the servers bought. */
  first: [number, number]
  /** igni each year after. */
  after: [number, number]
  /** igni over 4 years. */
  four: [number, number]
}[] = [
  { workS: 60, label: '1 minute in 15', aws: 107.9, awsIdle: 49.3, idlePct: 46, servers: 3, first: [215.9, 218.9], after: [154, 157], four: [678, 690] },
  { workS: 300, label: '5 minutes in 15', aws: 337.8, awsIdle: 44.9, idlePct: 13, servers: 5, first: [259.9, 264.9], after: [156.7, 161.7], four: [730, 750] },
  { workS: 900, label: 'All the time', aws: 878.9, awsIdle: 0, idlePct: 0, servers: 11, first: [391.8, 402.8], after: [164.7, 175.7], four: [886, 930] },
]
