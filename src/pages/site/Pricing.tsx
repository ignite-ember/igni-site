import { useMemo, useState } from 'react'
import {
  AUTOPILOT_PRICES,
  CALENDLY_URL,
  CODEINDEX_PRICES,
  DOCCHAIN_PRICES,
  FACTORY_PER_YEAR,
  FLEET_PRICES,
  SEAT_CEILINGS,
  SEAT_MINIMUM,
  UNLIMITED,
  eur,
  eurK,
  eurSeat,
  graduatedPrice,
  marginalRates,
  seatRange,
} from './siteData'

/* ── The price calculator and the rate card ───────────────────────
 *
 * Shown on the landing page's pricing section when prices are published
 * (SHOW_PRICE_ESTIMATOR, priceFlag.ts), and always on the unlisted
 * /igni-pricing-internal page. Styles are in LandingPage.css (lp-est-*,
 * lp-ratecard), which both pages load.
 */

/**
 * The estimator shows one priced tile per band — ≤50 … ≤1,000 — and a
 * 3,000+ tile for the flat fee, with a slider that glides across them. The
 * slider is split into one equal segment per tile, so the handle lines up
 * with the tile boundaries; within a segment the headcount moves linearly
 * between that band's edges. The last segment is the climb from 1,000 to
 * 3,000, where the price rises gently to each module's flat fee: no tile is
 * lit there (the readout shows the exact price), and the 3,000+ tile lights
 * once the fee is flat. A ≤3,000 tile would show the same price as 3,000+.
 */
const SLIDER_STEPS = 1000
const FLAT_FROM = SEAT_CEILINGS[UNLIMITED - 1] // 3,000: the flat fee from here up
const RAMP_FROM = SEAT_CEILINGS[UNLIMITED - 2] // 1,000: the last band's ceiling
const BAND_BOUNDS: readonly number[] = [SEAT_MINIMUM, ...SEAT_CEILINGS]
const SEGMENTS = BAND_BOUNDS.length - 1 // 6: one per tile
/** The tiles, by price index: each band up to 1,000, then the flat fee. */
const TILES: readonly number[] = [...SEAT_CEILINGS.slice(0, UNLIMITED - 1).map((_, i) => i), UNLIMITED]

/** A tile's label: "≤ 200", or "3,000+" for the flat fee. */
function bandTileLabel(i: number): string {
  if (i === UNLIMITED) return `${FLAT_FROM.toLocaleString('en-US')}+`
  return `≤ ${SEAT_CEILINGS[i].toLocaleString('en-US')}`
}

/** The tile a headcount lights — a band, the flat fee, or none on the climb to it. */
function bandOf(people: number): number {
  if (people >= FLAT_FROM) return UNLIMITED
  if (people > RAMP_FROM) return -1
  for (let i = 0; i < UNLIMITED - 1; i++) if (people <= SEAT_CEILINGS[i]) return i
  return -1
}

/** A headcount's position along the slider, 0…1 (tile-aligned; 3,000 and up is the end). */
function sliderPosOf(people: number): number {
  const p = Math.min(Math.max(people, SEAT_MINIMUM), FLAT_FROM)
  let i = 0
  while (i < SEGMENTS - 1 && p > BAND_BOUNDS[i + 1]) i++
  const within = (p - BAND_BOUNDS[i]) / (BAND_BOUNDS[i + 1] - BAND_BOUNDS[i])
  return (i + within) / SEGMENTS
}

/** The headcount at a slider position, rounded to a tidy number for its size. */
function seatsAtPos(pos: number): number {
  if (pos >= 1) return FLAT_FROM
  const x = Math.max(0, pos) * SEGMENTS
  const i = Math.min(SEGMENTS - 1, Math.floor(x))
  const raw = BAND_BOUNDS[i] + (x - i) * (BAND_BOUNDS[i + 1] - BAND_BOUNDS[i])
  if (raw < 100) return Math.round(raw / 5) * 5
  if (raw < 500) return Math.round(raw / 10) * 10
  return Math.round(raw / 25) * 25
}

/** Clicking a tile jumps to it: the band's ceiling, or where the fee goes flat. */
function bandTarget(i: number): number {
  return i === UNLIMITED ? FLAT_FROM : SEAT_CEILINGS[i]
}

/* ── The landing page ──────────────────────────────────────────────
 *
 * Written for the person who signs, not the person who installs: the
 * engineering lead (does it make my teams faster), the CISO (where does
 * our data go) and the CTO or head of AI (do we own anything at the
 * end). The previous page sold a coding agent priced as a GPU bill; the
 * product is now an agentic platform for every department, with three
 * modules sold separately and a factory that builds the customer's own
 * models.
 *
 * Every commercial fact comes from Ignite Ember's product catalogue, which
 * wins where this page and an engineering doc disagree: the prices, the
 * buyer story and the pilot. Two rules hold everywhere below:
 *
 *  * Ignite Ember never hosts. The platform runs on the customer's
 *    hardware, owned or rented, and nothing on this page offers to run
 *    it for them.
 *  * Never present an estimate as a fact. Measured numbers say where
 *    they were measured; the department scenarios are marked as
 *    illustrations; anything not built yet says so in the same breath.
 */

/* ── Deal estimator ───────────────────────────────────────────────
 *
 * The price list as a decision a manager actually makes: which module,
 * for how many of the people who would use it, and whether to add the
 * Factory and Autopilot. Each module is a separate line on the quote because it
 * is a separate licence — nothing here discounts for taking both.
 *
 * Presets are the catalog's own worked examples, so the three buttons
 * show deals the business has already reasoned through rather than
 * numbers invented to look small.
 */
/** A deal is a headcount per module (null = not taken) plus the flat Factory. */
type Deal = {
  codeindex: number | null
  documents: number | null
  fleet: number | null
  factory: boolean
  autopilot: number | null
}

const PRESETS: { id: string; label: string; who: string; deal: Deal }[] = [
  {
    id: 'team',
    label: 'One team',
    who: '50 developers on CodeIndex',
    deal: { codeindex: 50, documents: null, fleet: null, factory: false, autopilot: null },
  },
  {
    id: 'department',
    label: 'One department',
    who: '100 developers on CodeIndex, 200 people on DocChain',
    deal: { codeindex: 100, documents: 200, fleet: null, factory: false, autopilot: null },
  },
  {
    id: 'several',
    label: 'Several departments',
    who: '500 developers on CodeIndex, 1,000 people on DocChain, and the Factory',
    deal: { codeindex: 500, documents: 1000, fleet: null, factory: true, autopilot: null },
  },
]

function annualFor(deal: Deal): {
  codeindex: number
  documents: number
  fleet: number
  factory: number
  autopilot: number
  total: number
} {
  const codeindex = deal.codeindex === null ? 0 : graduatedPrice(CODEINDEX_PRICES, deal.codeindex)
  const documents = deal.documents === null ? 0 : graduatedPrice(DOCCHAIN_PRICES, deal.documents)
  const fleet = deal.fleet === null ? 0 : graduatedPrice(FLEET_PRICES, deal.fleet)
  const factory = deal.factory ? FACTORY_PER_YEAR : 0
  const autopilot = deal.autopilot === null ? 0 : graduatedPrice(AUTOPILOT_PRICES, deal.autopilot)
  return {
    codeindex,
    documents,
    fleet,
    factory,
    autopilot,
    total: codeindex + documents + fleet + factory + autopilot,
  }
}

function HeadcountField({
  id,
  label,
  unit,
  value,
  prices,
  onChange,
  tone,
}: {
  id: string
  label: string
  /** "developers" or "people" — what the headcount is counted in. */
  unit: string
  value: number | null
  prices: number[]
  onChange: (v: number | null) => void
  /** The module's colour, as on its card: Fleet blue, Autopilot violet. */
  tone?: 'fleet' | 'factory'
}) {
  const on = value !== null
  const price = on ? graduatedPrice(prices, value) : 0
  // The blended rate per person: it falls as seats are added, which is the
  // graduated discount made visible. Divided by the billed seats (never
  // below the minimum), so a team under 10 shows the minimum's real rate.
  const each = on && value ? price / Math.max(value, SEAT_MINIMUM) : 0
  const sliderVal = on ? Math.round(sliderPosOf(value) * SLIDER_STEPS) : 0
  const fillPct = (sliderVal / SLIDER_STEPS) * 100
  const active = on ? bandOf(value) : -1
  return (
    <div className={`lp-est-field${tone ? ` lp-est-field--${tone}` : ''}${on ? '' : ' lp-est-field--off'}`}>
      <div className="lp-est-topline">
        <span className="lp-est-label" id={`${id}-label`}>
          {label}
        </span>
        <div className="lp-est-readout">
          <input
            id={`${id}-input`}
            className="lp-est-num"
            type="number"
            min={SEAT_MINIMUM}
            step={1}
            inputMode="numeric"
            placeholder="—"
            value={value ?? ''}
            aria-label={`${label} — exact ${unit}`}
            onChange={(e) => {
              const n = e.target.value.trim()
              onChange(n === '' ? null : Math.max(1, Math.floor(Number(n) || 0)))
            }}
            onBlur={() => {
              // Licences start at the minimum; a smaller number snaps up to it.
              if (value !== null && value < SEAT_MINIMUM) onChange(SEAT_MINIMUM)
            }}
          />
          <span className="lp-est-numunit">{unit}</span>
          <span className="lp-est-pricegroup" aria-live="polite">
            {on ? (
              <>
                <span className="lp-est-big">
                  {eur.format(price)}
                  <small>/yr</small>
                </span>
                <span className="lp-est-each">{eurSeat(each)} each</span>
              </>
            ) : (
              <button
                type="button"
                className="lp-est-add"
                onClick={() => onChange(SEAT_CEILINGS[1])}
              >
                Add
              </button>
            )}
          </span>
          <button
            type="button"
            className={`lp-est-off${on ? '' : ' lp-est-off--on'}`}
            aria-pressed={!on}
            onClick={() => onChange(null)}
          >
            Not now
          </button>
        </div>
      </div>

      <div className="lp-est-bands" role="group" aria-labelledby={`${id}-label`}>
        {TILES.map((i) => (
          <button
            type="button"
            key={i}
            className={`lp-est-seg-btn${active === i ? ' lp-est-seg-btn--on' : ''}`}
            aria-pressed={active === i}
            onClick={() => onChange(bandTarget(i))}
          >
            <span className="lp-est-seg-top">{bandTileLabel(i)}</span>
            <span className="lp-est-seg-unit">{eurK(prices[i])}</span>
          </button>
        ))}
      </div>

      <input
        type="range"
        className="lp-est-range"
        min={0}
        max={SLIDER_STEPS}
        step={1}
        value={sliderVal}
        disabled={!on}
        aria-label={`${label} — headcount slider`}
        style={{ ['--fill' as string]: `${fillPct}%` }}
        onChange={(e) => onChange(seatsAtPos(Number(e.target.value) / SLIDER_STEPS))}
      />
    </div>
  )
}

export function DealEstimator() {
  const [deal, setDeal] = useState<Deal>(PRESETS[1].deal)
  const annual = useMemo(() => annualFor(deal), [deal])
  const activePreset = PRESETS.find(
    (p) =>
      p.deal.codeindex === deal.codeindex &&
      p.deal.documents === deal.documents &&
      p.deal.fleet === deal.fleet &&
      p.deal.factory === deal.factory &&
      p.deal.autopilot === deal.autopilot,
  )

  return (
    <div className="lp-est">
      <div className="lp-est-controls">
        <div className="lp-est-presets" role="group" aria-label="Example deals">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={activePreset?.id === p.id}
              className={`lp-est-preset${activePreset?.id === p.id ? ' lp-est-preset--on' : ''}`}
              onClick={() => setDeal(p.deal)}
            >
              <strong>{p.label}</strong>
              <span>{p.who}</span>
            </button>
          ))}
        </div>

        <HeadcountField
          id="lp-est-codeindex"
          label="CodeIndex: developers who use it"
          unit="developers"
          value={deal.codeindex}
          prices={CODEINDEX_PRICES}
          onChange={(v) => setDeal((d) => ({ ...d, codeindex: v }))}
        />
        <HeadcountField
          id="lp-est-documents"
          label="DocChain: people who use it"
          unit="people"
          value={deal.documents}
          prices={DOCCHAIN_PRICES}
          onChange={(v) => setDeal((d) => ({ ...d, documents: v }))}
        />
        <HeadcountField
          id="lp-est-fleet"
          label="Fleet: people who use it (each includes as many apps)"
          unit="people"
          tone="fleet"
          value={deal.fleet}
          prices={FLEET_PRICES}
          onChange={(v) => setDeal((d) => ({ ...d, fleet: v }))}
        />

        <label className="lp-est-check lp-est-check--factory">
          <input
            type="checkbox"
            checked={deal.factory}
            onChange={(e) =>
              setDeal((d) => ({
                ...d,
                factory: e.target.checked,
                // Autopilot sits on top of the Factory.
                autopilot: e.target.checked ? d.autopilot : null,
              }))
            }
          />
          <span>
            Factory
            <em>{eur.format(FACTORY_PER_YEAR)} a year, for any number of domain models</em>
          </span>
        </label>
        <HeadcountField
          id="lp-est-autopilot"
          label="Autopilot, on top of the Factory: people whose conversations it learns from"
          unit="people"
          tone="factory"
          value={deal.autopilot}
          prices={AUTOPILOT_PRICES}
          onChange={(v) =>
            setDeal((d) => ({ ...d, autopilot: v, factory: v === null ? d.factory : true }))
          }
        />
        {/* Phones only: the quote is a screen below the choices, so the
            total stays pinned to the bottom of them while they change. */}
        <div className="lp-est-pin" aria-hidden>
          <span>Per year, list price</span>
          <strong>{eur.format(annual.total)}</strong>
        </div>
      </div>

      <div className="lp-est-quote" aria-live="polite">
        <span className="lp-est-quote-kicker">Estimate at list price, excl. VAT</span>
        <ul className="lp-est-lines">
          <li>
            <span>
              igni base platform
              <em>agents, models, sign-in, roles, audit trail</em>
            </span>
            <strong>{eur.format(0)}</strong>
          </li>
          {deal.codeindex !== null && (
            <li className="lp-est-line-codeindex">
              <span>
                CodeIndex
                <em>
                  {deal.codeindex.toLocaleString('en-US')} developers ·{' '}
                  {eurSeat(annual.codeindex / deal.codeindex)} each
                </em>
              </span>
              <strong>{eur.format(annual.codeindex)}</strong>
            </li>
          )}
          {deal.documents !== null && (
            <li className="lp-est-line-documents">
              <span>
                DocChain
                <em>
                  {deal.documents.toLocaleString('en-US')} people ·{' '}
                  {eurSeat(annual.documents / deal.documents)} each
                </em>
              </span>
              <strong>{eur.format(annual.documents)}</strong>
            </li>
          )}
          {deal.fleet !== null && (
            <li className="lp-est-line-fleet">
              <span>
                Fleet
                <em>
                  {deal.fleet.toLocaleString('en-US')} people, as many apps ·{' '}
                  {eurSeat(annual.fleet / deal.fleet)} each
                </em>
              </span>
              <strong>{eur.format(annual.fleet)}</strong>
            </li>
          )}
          {deal.factory && (
            <li className="lp-est-line-factory">
              <span>
                Factory
                <em>any number of domain models</em>
              </span>
              <strong>{eur.format(annual.factory)}</strong>
            </li>
          )}
          {deal.autopilot !== null && (
            <li className="lp-est-line-autopilot">
              <span>
                Autopilot
                <em>
                  {deal.autopilot.toLocaleString('en-US')} people ·{' '}
                  {eurSeat(annual.autopilot / deal.autopilot)} each
                </em>
              </span>
              <strong>{eur.format(annual.autopilot)}</strong>
            </li>
          )}
        </ul>
        <div className="lp-est-total">
          <span>Per year</span>
          <strong className="lp-est-total-annual">{eur.format(annual.total)}</strong>
        </div>
        <p className="lp-est-fine">
          Each paid module starts at {SEAT_MINIMUM} seats; a smaller team is billed as{' '}
          {SEAT_MINIMUM}. Third-line support from Ignite Ember is included. Your hardware
          is not, and neither are your integrator&rsquo;s services: installation,
          accreditation, identity and CI integration, and first- and second-line support.
          Your integrator sends the final quote.
        </p>
        <a
          href={CALENDLY_URL}
          className="landing-btn-primary"
          target="_blank"
          rel="noopener noreferrer"
        >
          Scope a pilot
        </a>
      </div>
    </div>
  )
}

/**
 * The per-person rate for every team size, and how the bands add up.
 * `termsBelow`: the page sets out the pilot terms further down, as the
 * landing page does.
 */
export function RateCard({ termsBelow = false }: { termsBelow?: boolean }) {
  return (
    <>
      <details className="lp-pricelist">
        <summary>See the full rate card</summary>
        <div className="lp-table-wrap">
          <table className="lp-table lp-ratecard">
            <thead>
              <tr>
                <th>Team size</th>
                <th>CodeIndex<small>a developer</small></th>
                <th>DocChain<small>a person</small></th>
                <th>Fleet<small>a person</small></th>
                <th>Autopilot<small>a person</small></th>
              </tr>
            </thead>
            <tbody>
              {SEAT_CEILINGS.map((_, i) => (
                <tr key={i}>
                  <td>{seatRange(i)}</td>
                  <td>{eurSeat(marginalRates(CODEINDEX_PRICES)[i])}</td>
                  <td>{eurSeat(marginalRates(DOCCHAIN_PRICES)[i])}</td>
                  <td>{eurSeat(marginalRates(FLEET_PRICES)[i])}</td>
                  <td>{eurSeat(marginalRates(AUTOPILOT_PRICES)[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="lp-note">
        Graduated: each band&rsquo;s rate applies only to the people in it, so a fee is
        the sum across the bands a team spans and a bigger team never reprices the
        people below it. Each module starts at a {SEAT_MINIMUM}-seat minimum and a
        smaller team is billed as {SEAT_MINIMUM}, so the smallest licence is{' '}
        {eur.format(graduatedPrice(FLEET_PRICES, SEAT_MINIMUM))} a year on Fleet,{' '}
        {eur.format(graduatedPrice(CODEINDEX_PRICES, SEAT_MINIMUM))} on CodeIndex and{' '}
        {eur.format(graduatedPrice(DOCCHAIN_PRICES, SEAT_MINIMUM))} on DocChain. The
        per-seat rate keeps falling as a team grows, reaching each module&rsquo;s ceiling at
        3,000 people (CodeIndex {eurK(CODEINDEX_PRICES[UNLIMITED])}, DocChain{' '}
        {eurK(DOCCHAIN_PRICES[UNLIMITED])}, Fleet {eurK(FLEET_PRICES[UNLIMITED])}, Autopilot{' '}
        {eurK(AUTOPILOT_PRICES[UNLIMITED])} a year); above 3,000 the licence is a flat fee, with
        no further per-person charge. List prices in EUR, excluding VAT.
        Multi-year, multi-module and group-wide agreements are quoted; your integrator
        quotes the final price. No licence fee is due until a pilot meets the criteria
        you agree{termsBelow ? ', as set out below' : ''}.
      </p>
    </>
  )
}
