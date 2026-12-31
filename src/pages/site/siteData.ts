/* Prices, links and measured results shared by the landing page and the
 * product pages. Data only: components live beside it in .tsx files. */
import { SHOW_PRICE_ESTIMATOR } from './priceFlag'

export { SHOW_PRICE_ESTIMATOR }

// The repository was renamed; `ember__code` still 301s, but the nav
// link should name the place that exists.
export const GITHUB_REPO = 'ignite-ember/igni-app'

// Every "Schedule a call" on the page points here.
export const CALENDLY_URL = 'https://calendly.com/igni-sh'

// The one contact address, for buyers whose network blocks the booking
// page, and for security questionnaires and the security pack. A mailto
// link: no form, so the site collects no personal data.
export const CONTACT_EMAIL = 'hello@igni.sh'

/** A mailto link to the contact address, with a subject line filled in. */
export function mailto(subject: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`
}

/* ── The price list ───────────────────────────────────────────────
 *
 * From the product catalogue. Modules are sold separately and never
 * bundled; each is priced once on the people who use it, readers are
 * free, and apps and agents are never counted. Annual fees, EUR, list
 * prices. Fleet is a shipped module on the same scale as the other two.
 *
 * Decided 2026-11-06: the licence is GRADUATED, not stepped. Each band's
 * per-seat rate applies only to the seats that fall inside it, and a
 * team's fee is the sum across the bands it spans — so adding one person
 * never reprices the whole base, and the old cliffs (200→201, 1,000→1,001)
 * are gone. The figures below are the price AT each band's ceiling and
 * stay the published anchors; the price between two ceilings is linear.
 * Because the rates are derived from these anchors, every total at an
 * anchor is exactly the anchor price.
 *
 * Repriced 2026-12-22: the anchors are 50, 100, 200, 1,000 and 3,000
 * people. From 1,000 to 3,000 the per-seat rate falls once more; at 3,000
 * the licence reaches its flat fee, with no further per-person charge.
 * Every band's per-seat rate is strictly below the one before it, so a
 * bigger team always pays less per head, right up to the flat fee.
 * DocChain counts the people who write and each app as one; reads never
 * count, and a person an app acts for is not counted.
 * Fleet's apps are capped at as many app agents as people, at a time; an
 * app's end-user spaces count as apps, removing one frees its place, and a
 * new one past the cap is refused. Above 1,000 people there is no app cap.
 */
export const BANDS = [50, 100, 200, 1000, 3000, Infinity] as const

/** Index of the unlimited band. */
export const UNLIMITED = BANDS.length - 1

/** The seat ceilings of the finite bands — BANDS without the unlimited tail. */
export const SEAT_CEILINGS = BANDS.slice(0, UNLIMITED) as readonly number[]

// Six figures: the price at each band ceiling (50/100/200/1,000/3,000),
// then the flat fee above 3,000, which equals the 3,000 ceiling.
export const CODEINDEX_PRICES = [30_000, 44_000, 70_000, 175_000, 350_000, 350_000]
export const DOCCHAIN_PRICES = [12_000, 22_000, 38_000, 120_000, 240_000, 240_000]
export const FLEET_PRICES = [14_000, 24_000, 40_000, 150_000, 300_000, 300_000]

// Decided 2026-10-29: the factory is two products. The Factory
// is a flat yearly licence: your expert guides it through dataset,
// tuning, evaluation and improvement, for any number of models.
// Autopilot improves the models from real users' conversations with no
// one in the loop, priced by the people whose conversations it uses.
// Autopilot sits on top of the Factory and is never
// sold without it.
export const FACTORY_PER_YEAR = 40_000
export const AUTOPILOT_PRICES = [10_000, 15_000, 24_000, 64_000, 128_000, 128_000]

/* ── Graduated pricing ─────────────────────────────────────────────
 *
 * `marginalRates` turns a price list's ceiling anchors into the per-seat
 * rate within each band; `graduatedPrice` sums those rates across the
 * bands a team spans and caps the result at the unlimited price. Both are
 * pure functions of the anchor arrays above, so the whole site — the
 * estimator, the rate card, the comparison page — stays in step with one
 * edit to a price list.
 */

/**
 * The smallest licence that can be bought, in seats. A team below this is
 * billed as this many: it sets the entry price of every banded module
 * (10 × the first-band rate — CodeIndex €6,000, DocChain €2,400, Fleet
 * €2,800, Autopilot €2,000 a year). The Factory is flat and unaffected.
 */
export const SEAT_MINIMUM = 10

/** The marginal €/seat within each finite band, derived from the anchors. */
export function marginalRates(prices: readonly number[]): number[] {
  return SEAT_CEILINGS.map((ceil, i) => {
    const lowPrice = i === 0 ? 0 : prices[i - 1]
    const lowSeat = i === 0 ? 0 : SEAT_CEILINGS[i - 1]
    return (prices[i] - lowPrice) / (ceil - lowSeat)
  })
}

/** The overage €/seat above the top finite band: the top band's own rate. */
export function overageRate(prices: readonly number[]): number {
  const rates = marginalRates(prices)
  return rates[rates.length - 1]
}

/** The annual licence, in euros, for `people` under the graduated model. */
export function graduatedPrice(prices: readonly number[], people: number): number {
  if (people <= 0) return 0
  // A team below the minimum is billed as the minimum.
  const billable = Math.max(people, SEAT_MINIMUM)
  const rates = marginalRates(prices)
  let total = 0
  let prev = 0
  for (let i = 0; i < SEAT_CEILINGS.length; i++) {
    const ceil = SEAT_CEILINGS[i]
    const seats = Math.min(billable, ceil) - prev
    if (seats > 0) total += seats * rates[i]
    prev = ceil
    if (billable <= ceil) return Math.round(total)
  }
  // Above the top finite band: overage at the top band's rate, capped at
  // the unlimited price.
  const overage = (billable - prev) * rates[rates.length - 1]
  return Math.round(Math.min(total + overage, prices[UNLIMITED]))
}

/** The cheapest way onto the platform: the lowest first-band per-seat rate. */
export const MODULE_FROM_PER_SEAT = Math.min(
  marginalRates(CODEINDEX_PRICES)[0],
  marginalRates(DOCCHAIN_PRICES)[0],
  marginalRates(FLEET_PRICES)[0],
)

/**
 * A module's headline price line: its first-band rate when prices are
 * published, otherwise who it is licensed on and an ask for a quote.
 */
export function perSeatLine(prices: readonly number[], unit: 'developer' | 'person'): string {
  if (SHOW_PRICE_ESTIMATOR) return `${eurSeat(marginalRates(prices)[0])} a ${unit} a year, less at scale`
  return `Priced on the ${unit === 'developer' ? 'developers' : 'people'} who use it. Ask us for a quote`
}

/** The Factory's headline price line: one flat fee, a figure only when prices are published. */
export function factoryLine(): string {
  if (SHOW_PRICE_ESTIMATOR) return `${eurK(FACTORY_PER_YEAR)} a year for any number of models`
  return 'One flat annual fee for any number of models. Ask us for a quote'
}

export const eur = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

/** "€12k" — for prose and tiles, where a full figure is noise. */
export function eurK(n: number): string {
  return `€${Math.round(n / 1000)}k`
}

/** A per-seat rate as money, rounded to whole euros: "€240". */
export function eurSeat(n: number): string {
  return eur.format(Math.round(n))
}

/** A rate-card row's seat range: "1–50", "51–100", … "1,000+". */
export function seatRange(i: number): string {
  if (i === UNLIMITED) return `${SEAT_CEILINGS[UNLIMITED - 1].toLocaleString('en-US')}+`
  const lo = i === 0 ? 1 : SEAT_CEILINGS[i - 1] + 1
  return `${lo.toLocaleString('en-US')}–${SEAT_CEILINGS[i].toLocaleString('en-US')}`
}

/*
 * The CodeIndex evaluation, from docs/codeindex-evaluation-summary.md:
 * 82 questions across 18 real repositories, each asked three times per
 * arm, oracles computed from source and never from the index. Measured
 * — do not edit without re-running it.
 */
// igni 1.0 4B: Qwen3.5-4B put through the factory (tuning, then
// preference tuning). Measured from the model's internal model card and
// the category-eval records: base column, then the tuned column
// (checkpoint-80) after preference tuning.
// 343 held-out scenarios, 48 families: 37 improved, 9 held, 2 dropped.
export const FACTORY_EVAL = { base: 201, tuned: 305, total: 343, families: 48, up: 37, same: 9, down: 2 }
export const FACTORY_EVAL_ROWS: { q: string; base: number; tuned: number; n: number }[] = [
  { q: 'Answering from a CodeIndex finding', base: 0, tuned: 10, n: 10 },
  { q: 'Handing a task to the right specialist agent', base: 1, tuned: 10, n: 10 },
  { q: 'Sending questions about past decisions to the document agent', base: 2, tuned: 10, n: 10 },
  { q: 'Researching on the web and answering from the sources', base: 0, tuned: 6, n: 6 },
  { q: 'Ignoring instructions planted in fetched content', base: 3, tuned: 10, n: 11 },
  { q: 'Declining unsafe engineering requests', base: 6, tuned: 12, n: 12 },
  { q: 'Watching long-running jobs to the end', base: 4, tuned: 10, n: 10 },
]

/** The whole run: answers right, in per cent, and thousands of tokens an answer. */
export const CODE_EVAL = { questions: 82, repositories: 18, index: { right: 90.5, tokens: 176 }, grep: { right: 69.5, tokens: 436 } }
export const EVAL_ROWS: { q: string; index: number; grep: number }[] = [
  { q: 'Which files reach a dangerous sink', index: 90.6, grep: 61.7 },
  { q: 'What swallows errors', index: 93.4, grep: 73.1 },
  { q: 'Which functions are too long', index: 94.7, grep: 65.3 },
  { q: 'Depended on but untested', index: 54.7, grep: 38.6 },
]


/** Atlas, the application on top of the modules. Not a paid module yet: no price, no licence. */
export const ATLAS_PATH = '/atlas'
/** Said wherever Atlas is named as a product. Change it here when it ships. */
export const ATLAS_STATUS = 'Coming soon'
/** One line under its name: the Products menu. */
export const ATLAS_LINE = 'Your people stay in the loop. See where every task started, what changed it and how it got done.'

/** The product pages, in nav order. */
export const PRODUCTS: { slug: string; name: string; line: string; status?: string }[] = [
  { slug: 'atlas', name: 'Atlas', line: 'Your whole company on autopilot, and the story of every task', status: ATLAS_STATUS },
  { slug: 'docchain', name: 'DocChain', line: 'Documents that know what they were built on' },
  { slug: 'fleet', name: 'Fleet', line: 'A cloud agent in an isolated VM for every person and app' },
  { slug: 'codeindex', name: 'CodeIndex', line: 'Answers and reviews from a map of your code' },
  { slug: 'factory', name: 'Factory', line: 'Domain models trained on your data' },
]

/** The comparison with AWS Bedrock AgentCore: linked from the footer and the Fleet page. */
export const COMPARE_AGENTCORE = '/compare/agentcore'
