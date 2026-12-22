/**
 * Whether the site publishes per-person prices: the estimator, the rate
 * cards and every "€X a person" line. Off since 2026-12-22 while prices
 * are being set; the price anchors stay in siteData.ts, so setting this to
 * true restores everything.
 */
export const SHOW_PRICE_ESTIMATOR: boolean = false
