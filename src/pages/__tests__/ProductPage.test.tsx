/**
 * The product pages: one per paid module, on the public site.
 *
 * The same rules as the landing page. Measured numbers are drawn to the
 * value they print; anything not finished says so on the page; and the
 * Factory page says that the customer's Factory makes no external calls.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/render'

// These tests cover the published price list; the site ships with it off
// (priceFlag.ts), and pricingHidden.test.tsx covers that default.
vi.mock('../site/priceFlag', () => ({ SHOW_PRICE_ESTIMATOR: true }))
import { ProductPage } from '../ProductPage'

const SLUGS = ['codeindex', 'docchain', 'fleet', 'factory'] as const

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  )
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderProduct(slug: string) {
  return renderWithProviders(
    <Routes>
      <Route path={`/${slug}`} element={<ProductPage slug={slug} />} />
    </Routes>,
    { route: `/${slug}` },
  )
}

describe('every product page', () => {
  test.each(SLUGS)('%s has a price, proof and its docs', (slug) => {
    renderProduct(slug)

    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
    // Per-seat for the graduated modules ("€240 a developer a year"); flat for
    // the Factory ("€40k a year").
    expect(document.querySelector('#price')?.textContent).toMatch(/€[\d,]+k? a (?:developer|person|year)/)
    // The not-finished list is per module: see Fleet's tests below.
    expect(document.querySelector('a[href^="/docs/"]')).not.toBeNull()
    const others = Array.from(document.querySelectorAll('.pp-others h4 a')).map((a) => a.getAttribute('href'))
    expect(others.sort()).toEqual(SLUGS.filter((s) => s !== slug).map((s) => `/${s}`).sort())
  })

  test.each(SLUGS)('%s does not open with the money', (slug) => {
    renderProduct(slug)
    expect(document.querySelector('.landing-hero')?.textContent).not.toMatch(/€|price|priced/i)
  })

  test.each(SLUGS)('%s labels its illustration as one', (slug) => {
    renderProduct(slug)
    expect(document.querySelector('.ps .ps-note')?.textContent).toMatch(/illustration/i)
  })

  test.each(SLUGS)('%s goes through its scenes one at a time, and round', (slug) => {
    renderProduct(slug)
    const titles = Array.from(document.querySelectorAll('.ps-word h3')).map((h) => h.textContent)
    const shown = () => Array.from(document.querySelectorAll('.ps-word[aria-hidden="false"] h3')).map((h) => h.textContent)
    expect(titles.length).toBeGreaterThanOrEqual(4)
    expect(screen.getByRole('button', { name: 'Previous screen' })).toBeDisabled()
    for (const title of [...titles, titles[0]]) {
      expect(shown()).toEqual([title])
      fireEvent.click(screen.getByRole('button', { name: 'Next screen' }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Previous screen' }))
    expect(shown()).toEqual([titles[0]])
  })

  test.each(SLUGS)('%s calls nothing on load', (slug) => {
    renderProduct(slug)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('CodeIndex', () => {
  test('opens with the race against ripgrep, with the scores the proof prints', () => {
    renderProduct('codeindex')
    expect(document.querySelector('.ps-word[aria-hidden="false"]')?.textContent).toMatch(/ripgrep/)
    const proof = document.querySelector('#proof')?.textContent ?? ''
    for (const racer of ['grep', 'index']) {
      const score = document.querySelector(`.ps-racer--${racer} .ps-racer-score b`)?.textContent ?? ''
      const tokens = document.querySelector(`.ps-racer--${racer} .ps-racer-tokens b`)?.textContent ?? ''
      expect(score).toMatch(/^[\d.]+%$/)
      expect(proof).toContain(score)
      expect(tokens).toMatch(/^\d+k$/)
      expect(proof).toContain(tokens)
    }
  })

  test('each pair of bars is drawn to the value it prints', () => {
    renderProduct('codeindex')

    const lines = Array.from(document.querySelectorAll('.lp-eval-line'))
    expect(lines.length).toBeGreaterThan(3)
    for (const line of lines) {
      const printed = Number((line.querySelector('em')?.textContent ?? '').replace('%', ''))
      const width = parseFloat((line.querySelector('.lp-eval-bar > span') as HTMLElement).style.width)
      expect(width).toBeCloseTo(printed, 5)
    }
  })

  test('CodeIndex is the first bar of every pair and beats text search on each', () => {
    renderProduct('codeindex')
    for (const row of Array.from(document.querySelectorAll('.lp-eval-row'))) {
      const [ours, grep] = Array.from(row.querySelectorAll('.lp-eval-line em')).map((e) =>
        Number((e.textContent ?? '').replace('%', '')),
      )
      expect(ours).toBeGreaterThan(grep)
    }
  })
})

describe('the Factory (igni 1.0 4B showcase)', () => {
  // igni__fine-tuning: model card and the two category-eval docs.
  test('each bar is drawn to the score it prints, and tuning never loses', () => {
    renderProduct('factory')
    const rows = Array.from(document.querySelectorAll('.lp-eval-row'))
    expect(rows.length).toBeGreaterThan(3)
    for (const row of rows) {
      const scores = Array.from(row.querySelectorAll('.lp-eval-line')).map((line) => {
        const [got, of] = (line.querySelector('em')?.textContent ?? '').split('/').map(Number)
        const width = parseFloat((line.querySelector('.lp-eval-bar > span') as HTMLElement).style.width)
        expect(width).toBeCloseTo((got / of) * 100, 5)
        return got
      })
      expect(scores[0]).toBeGreaterThan(scores[1])
    }
  })

  test('the headline is the measured 305 of 343, against 201 before', () => {
    renderProduct('factory')
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/88\.9%/)
    expect(text).toMatch(/58\.6% before/)
    expect(text).toMatch(/37 of 48/)
    expect(text).toMatch(/MiniMax-M2\.7 judge/)
  })

  test('shows that every conversation goes on teaching it, and that Autopilot is in build', () => {
    renderProduct('factory')
    const titles = Array.from(document.querySelectorAll('.ps-word h3')).map((h) => h.textContent)
    expect(titles.slice(3)).toEqual(['It learns from every conversation.', 'And it is yours.'])
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Next screen' }))
    expect(document.querySelector('.ps-word[aria-hidden="false"] h3')?.textContent).toMatch(/every conversation/)
    expect(document.querySelector('.ps-note')?.textContent).toMatch(/in build/)
  })

  test('the customer’s Factory makes no external calls, and is not sold as built', () => {
    renderProduct('factory')
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/makes no external calls/)
    expect(document.querySelector('.lp-pill--build')?.textContent).toMatch(/In build/)
    expect(text).toMatch(/€40k a year for any number of models/)
  })
})

describe('Fleet', () => {
  test('is presented as shipped, with no in-build label', () => {
    // Decided 2026-10-28 for the landing page; its own page says the same.
    renderProduct('fleet')
    expect(document.querySelector('.lp-pill--build')).toBeNull()
    expect(document.body.textContent).not.toMatch(/In build/i)
  })

  test('lists nothing as not finished', () => {
    renderProduct('fleet')
    expect(document.querySelector('.pp-notyet')).toBeNull()
    expect(document.body.textContent).not.toMatch(/Not finished yet/)
  })

  test('the other modules still list what is not finished', () => {
    // Fleet's list was dropped on 2026-12-29; the rest keep theirs.
    for (const slug of ['codeindex', 'docchain', 'factory']) {
      renderProduct(slug)
      expect(document.querySelector('.pp-notyet summary')?.textContent).toBe('Not finished yet')
      cleanup()
    }
  })

  test('leaves the embedded chat to the landing page', () => {
    renderProduct('fleet')
    expect(document.querySelector('.lp-embed')).toBeNull()
  })

  test('draws each wake time to the value it prints', () => {
    renderProduct('fleet')
    const rows = Array.from(document.querySelectorAll('.pp-wakes li'))
    expect(rows).toHaveLength(4)
    for (const row of rows) {
      const [slow, typical] = Array.from(row.querySelectorAll<HTMLElement>('.pp-wake-bar i')).map((i) => parseFloat(i.style.width))
      const ms = (sel: string) => parseFloat(row.querySelector(sel)?.textContent ?? '')
      expect(slow / typical).toBeCloseTo(ms('em') / ms('strong'), 5)
    }
  })

  test('quotes the wake times measured on bare metal through the real gateway', () => {
    renderProduct('fleet')
    const text = document.body.textContent ?? ''
    expect(text).toMatch(/c3-highcpu-192-metal/)
    expect(text).toMatch(/31 ms/)
    expect(text).toMatch(/135 ms/)
    expect(text).not.toMatch(/~25 ms/)
  })

  test('links to the comparison with AWS Bedrock AgentCore', () => {
    renderProduct('fleet')
    expect(document.querySelector('.pp-docs a[href="/compare/agentcore"]')).not.toBeNull()
  })
})

describe('DocChain', () => {
  test('shows both ways to use it, with a real sample of the client', () => {
    renderProduct('docchain')

    const ways = Array.from(document.querySelectorAll('.pp-ways li strong')).map((h) => h.textContent)
    expect(ways).toEqual(['With igni’s agent', 'As your app’s backend'])
    const code = document.querySelector('.pp-ways .lp-code')?.textContent ?? ''
    expect(code).toContain('DocChain.as_app')
    expect(code).toContain('doc_chain.graph.cypher')
  })

  test('says deleting keeps history, and lists it as done, not as not finished', () => {
    renderProduct('docchain')

    const notYet = document.querySelector('.pp-notyet')?.textContent ?? ''
    expect(notYet).not.toMatch(/delet/i)
    expect(document.body.textContent).toContain('so it can be undeleted')
  })
})

describe('the other products', () => {
  test.each(['codeindex', 'fleet', 'factory'])('%s has no ways section', (slug) => {
    renderProduct(slug)
    expect(document.querySelector('.pp-ways')).toBeNull()
  })
})
