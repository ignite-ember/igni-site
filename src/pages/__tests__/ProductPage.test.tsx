/**
 * The product pages: one per paid module, on the public site.
 *
 * The same rules as the landing page. Measured numbers are drawn to the
 * value they print; anything not finished says so on the page; and the
 * Factory page says that the customer's Factory makes no external calls.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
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
    expect(document.querySelector('.lp-hero-note')?.textContent).toMatch(/€[\d,]+k? a (?:developer|person|year)/)
    // The not-finished list is per module: see Fleet's tests below.
    expect(document.querySelector('a[href^="/docs/"]')).not.toBeNull()
    expect(document.querySelectorAll('.lp-prod-other')).toHaveLength(SLUGS.length - 1)
  })

  test.each(SLUGS)('%s labels its illustration as one', (slug) => {
    renderProduct(slug)
    expect(document.querySelector('.lp-scn-visual .lp-illustrative')).not.toBeNull()
  })

  test.each(SLUGS)('%s calls nothing on load', (slug) => {
    renderProduct(slug)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('CodeIndex', () => {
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
    expect(document.querySelector('.lp-prod-notyet')).toBeNull()
    expect(document.body.textContent).not.toMatch(/Not finished yet/)
  })

  test('the other modules still list what is not finished', () => {
    // Fleet's list was dropped on 2026-12-29; the rest keep theirs.
    for (const slug of ['codeindex', 'docchain', 'factory']) {
      renderProduct(slug)
      expect(document.querySelector('.lp-prod-notyet h4')?.textContent).toBe('Not finished yet')
      cleanup()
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
    expect(document.querySelector('.lp-prod-docs a[href="/compare/agentcore"]')).not.toBeNull()
  })
})

describe('DocChain', () => {
  test('shows both ways to use it, with a real sample of the client', () => {
    renderProduct('docchain')

    const ways = Array.from(document.querySelectorAll('.lp-prod-ways .lp-sec-card h4')).map((h) => h.textContent)
    expect(ways).toEqual(['With igni’s agent', 'As your app’s backend'])
    const code = document.querySelector('.lp-prod-ways .lp-code')?.textContent ?? ''
    expect(code).toContain('DocChain.as_app')
    expect(code).toContain('doc_chain.graph.cypher')
  })

  test('says deleting keeps history, and lists it as done, not as not finished', () => {
    renderProduct('docchain')

    const notYet = document.querySelector('.lp-prod-notyet')?.textContent ?? ''
    expect(notYet).not.toMatch(/delet/i)
    expect(document.body.textContent).toContain('so it can be undeleted')
  })
})

describe('the other products', () => {
  test.each(['codeindex', 'fleet', 'factory'])('%s has no ways section', (slug) => {
    renderProduct(slug)
    expect(document.querySelector('.lp-prod-ways')).toBeNull()
  })
})
