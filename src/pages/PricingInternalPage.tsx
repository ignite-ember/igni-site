import { useEffect } from 'react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { SiteFooter, SiteNav } from './site/SiteChrome'
import { SectionHead } from './site/Sections'
import { DealEstimator, RateCard } from './site/Pricing'
import './landing-shared.css'
import './LandingPage.css'

/** Asks search engines not to index the page, for as long as it is open. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

/**
 * The price calculator and the rate card on a page of their own, for use
 * inside Ignite Ember while the public site publishes no prices
 * (SHOW_PRICE_ESTIMATOR, priceFlag.ts).
 *
 * Unlisted: nothing links here, it is not in the sitemap or robots.txt
 * (listing it there would publish the address), and it asks search engines
 * not to index it. It is not secret: anyone with the address can open it,
 * and the prices are in the site's code.
 */
export function PricingInternalPage() {
  useDocumentTitle('Pricing calculator (internal)')
  useNoIndex()

  return (
    <main className="landing landing--main lp">
      <SiteNav />

      <section id="pricing" className="landing-section lp-center">
        <SectionHead label="Internal" title="Pricing calculator">
          List prices for each module, by how many people use it. Not published on
          the site yet: share the figures with care.
        </SectionHead>
        <DealEstimator />
        <RateCard />
      </section>

      <SiteFooter />
    </main>
  )
}
