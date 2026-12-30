/**
 * Photograph the landing page's hero as public/og-image.png, 1200×630: the
 * link-preview image. It is the page itself, so its words are the hero's.
 *
 *     npm run og-image
 *
 * Re-render when the hero changes. The cat's fur needs a real GPU and the type
 * is the system's, so run it on macOS with Chrome installed. The view is 1000
 * wide and scaled up, which keeps the words readable at half size (600×315),
 * as most chat apps show it.
 */
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '../../public/og-image.png')

/** The hero fills the picture, with the name above it; what can be clicked goes. */
const CSS = `
  .landing-nav-inner > :not(.landing-nav-brand), .lp-hero-cta { display: none !important; }
  .landing-nav-name, .landing-nav-brand { font-size: 1.5rem !important; }
  /* The cat is on the pillow: the name takes its place. */
  .landing-nav-cat + * { margin-left: -2.375rem; }
  .landing-hero { box-sizing: border-box; height: calc(100vh - 56px - 28px); padding-block: 56px 0 !important; }
`

const server = await createServer({ root: join(HERE, '../..'), server: { port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 525 }, deviceScaleFactor: 1.2, colorScheme: 'dark' })
  await page.addInitScript((css) => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent = css
      document.head.append(style)
    })
  }, CSS)
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(() => document.fonts.ready)
  // The fur is drawn over the first moments.
  await page.waitForTimeout(3000)
  await page.screenshot({ path: OUT })
} finally {
  await browser.close()
  await server.close()
}
console.log(`wrote ${OUT}`)
