/**
 * The unlisted pricing page: the calculator and rate card for use inside
 * Ignite Ember while the public pages publish no prices. It shows them
 * whatever priceFlag.ts says, nothing links to it, and it is kept out of
 * search: not in the sitemap or robots.txt, and marked noindex.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/render'
import { routeObjects } from '../../../scripts/site-routes.mjs'
import { LandingPage } from '../LandingPage'
import { PricingInternalPage } from '../PricingInternalPage'
import { SHOW_PRICE_ESTIMATOR } from '../site/siteData'

const PATH = '/igni-pricing-internal'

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
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderAt(path: string, element: React.ReactElement) {
  return renderWithProviders(
    <Routes>
      <Route path={path} element={element} />
    </Routes>,
    { route: path },
  )
}

describe('the internal pricing page', () => {
  test('shows the calculator and the rate card while the public pages publish no prices', () => {
    expect(SHOW_PRICE_ESTIMATOR).toBe(false)
    renderAt(PATH, <PricingInternalPage />)
    expect(document.querySelector('.lp-est')).not.toBeNull()
    expect(document.querySelector('.lp-ratecard')).not.toBeNull()
    expect(document.body.textContent).toMatch(/Per year/)
    // Nothing below it sets out the pilot terms.
    expect(document.body.textContent).not.toMatch(/as set out below/)
  })

  test('asks search engines not to index it, and only while it is open', () => {
    const { unmount } = renderAt(PATH, <PricingInternalPage />)
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    unmount()
    expect(document.querySelector('meta[name="robots"]')).toBeNull()
  })

  test('nothing on the landing page links to it', () => {
    renderAt('/', <LandingPage />)
    expect(document.querySelector('a[href*="pricing-internal"]')).toBeNull()
  })

  test('is served, but not listed for search engines', () => {
    expect(routeObjects()).toContain('igni-pricing-internal')
    for (const file of ['public/sitemap.xml', 'public/robots.txt']) {
      expect(readFileSync(join(process.cwd(), file), 'utf8'), file).not.toContain('pricing-internal')
    }
  })
})
