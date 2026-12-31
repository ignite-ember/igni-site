import { lazy, Suspense, useState } from 'react'
import { ArrowRightIcon, ChevronDownIcon } from '@primer/octicons-react'
import { ATLAS_LINE, ATLAS_PATH, ATLAS_STATUS, PRODUCTS } from './siteData'
import './NavMenu.css'

/* ── The nav's Products menu ──────────────────────────────────────
 *
 * Atlas on top, alive and across the whole menu, because it runs on
 * everything below it. Then the four modules, each with its own drawing.
 * The drawings are fetched when somebody first reaches for the menu, so
 * a page that is only read (the docs) never loads them.
 */

const Art = lazy(() => import('./NavMenuArt'))

export function AtlasCard({ art, onClick }: { art: boolean; onClick?: () => void }) {
  return (
    <a href={ATLAS_PATH} className="nm-atlas" onClick={onClick}>
      <span className="nm-atlas-words">
        <span className="nm-atlas-name">
          <strong>Atlas</strong> <em>{ATLAS_STATUS}</em>
        </span>
        <span className="nm-atlas-title">Your whole company, on autopilot.</span>
        <span className="nm-atlas-line">{ATLAS_LINE}</span>
        <span className="nm-more" aria-hidden="true">
          See how it works <ArrowRightIcon size={16} />
        </span>
      </span>
      <span className="nm-art">{art && <Suspense fallback={null}><Art of="atlas" /></Suspense>}</span>
    </a>
  )
}

/** Opens on hover and on keyboard focus; no state to get stuck. */
export function ProductsMenu() {
  const [reached, setReached] = useState(false)
  return (
    <li className="lp-nav-products" onPointerEnter={() => setReached(true)} onFocus={() => setReached(true)}>
      <button type="button" className="lp-nav-products-btn" aria-haspopup="true">
        Products <ChevronDownIcon size={12} />
      </button>
      <div className="lp-nav-menu">
        <AtlasCard art={reached} />
        <div className="nm-modules">
          {PRODUCTS.filter((p) => p.slug !== 'atlas').map((p) => (
            <a key={p.slug} href={`/${p.slug}`} className={`nm-module nm-module--${p.slug}`}>
              <span className="nm-art">{reached && <Suspense fallback={null}><Art of={p.slug} /></Suspense>}</span>
              <strong>{p.name} <ArrowRightIcon size={16} /></strong>
              <span className="nm-line">{p.line}</span>
            </a>
          ))}
        </div>
      </div>
    </li>
  )
}
