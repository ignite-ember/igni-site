/**
 * The site as it ships while prices are being set (priceFlag.ts off): no
 * estimator, no rate card and no "€X a person" line anywhere, and the
 * pricing section asks for a quote instead. LandingPage.test.tsx and
 * ProductPage.test.tsx run with the flag on and cover the published list.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/render'
import { LandingPage } from '../LandingPage'
import { ProductPage } from '../ProductPage'
import { AtlasPage } from '../AtlasPage'
import {
  AUTOPILOT_PRICES,
  CODEINDEX_PRICES,
  DOCCHAIN_PRICES,
  FLEET_PRICES,
  SHOW_PRICE_ESTIMATOR,
  marginalRates,
} from '../site/siteData'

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

function render(path: string, element: React.ReactElement) {
  return renderWithProviders(
    <Routes>
      <Route path={path} element={element} />
    </Routes>,
    { route: path },
  )
}

// Per person, or the Factory's flat fee, which the flag once missed.
const PER_PERSON = /€[\d,]+k? a (person|developer|year)/

describe('prices are not published', () => {
  test('the flag is off', () => {
    expect(SHOW_PRICE_ESTIMATOR).toBe(false)
  })

  test('the landing page has no estimator, rate card or per-person price', () => {
    render('/', <LandingPage />)
    expect(document.querySelector('.lp-est')).toBeNull()
    expect(document.querySelector('.lp-ratecard')).toBeNull()
    expect(document.body.textContent).not.toMatch(PER_PERSON)
  })

  test('the pricing section asks for a quote, and the nav still lands on it', () => {
    render('/', <LandingPage />)
    const pricing = document.getElementById('pricing')
    expect(pricing).not.toBeNull()
    expect(pricing?.textContent).toMatch(/send a\s+quote/)
    expect(pricing?.querySelector('a[href^="mailto:"]')?.textContent).toMatch(/Ask for a quote/)
    expect(pricing?.textContent).toMatch(/Readers are free/)
  })

  test.each(['codeindex', 'docchain', 'fleet', 'factory'])('the %s page has no rate card or per-person price', (slug) => {
    render(`/${slug}`, <ProductPage slug={slug} />)
    expect(document.querySelector('.lp-ratecard')).toBeNull()
    expect(document.body.textContent).not.toMatch(PER_PERSON)
    expect(document.body.textContent).not.toMatch(/Estimate a deal/)
  })
})

describe('Atlas', () => {
  test('names no price at all', () => {
    render('/atlas', <AtlasPage />)
    expect(document.body.textContent).not.toMatch(/€/)
  })
})

describe('the price list itself', () => {
  test.each([
    ['CodeIndex', CODEINDEX_PRICES],
    ['DocChain', DOCCHAIN_PRICES],
    ['Fleet', FLEET_PRICES],
    ['Autopilot', AUTOPILOT_PRICES],
  ] as const)('%s costs strictly less per added person at every step', (_, prices) => {
    const rates = marginalRates(prices)
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeLessThan(rates[i - 1])
  })
})
