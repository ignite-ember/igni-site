import { useState, useMemo } from 'react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { Link } from 'react-router-dom'
import { TextInput } from '@primer/react'
import { ArrowRightIcon, BookIcon, SearchIcon } from '@primer/octicons-react'
import { Blankslate } from '@primer/react/experimental'
import {
  DOCS,
  PACKAGES,
  docHref,
  docPackage,
  packageHref,
  packageVersionLabel,
  type DocPackage,
} from '../docs/docsManifest'
import { ArticleCard } from '../docs/DocCards'
import { useLean } from './site/lean'
import { searchSdk } from '../docs/sdkManifest'
import './DocsPage.css'
import './SdkDocs.css'

/**
 * A tile on `/docs`: a package's title, a one-line description and its
 * current version, linking into that package's docs.
 */
function PackageCard({ pkg }: { pkg: DocPackage }) {
  return (
    <Link className="product-card dx-tile" to={packageHref(pkg)}>
      <h2 className="product-card-title">{pkg.title}</h2>
      <p>{pkg.tagline}</p>
      <span className="product-card-foot">
        {packageVersionLabel(pkg)} <ArrowRightIcon size={16} />
      </span>
    </Link>
  )
}

/** The SDKs' tile: the whole last row, and black, as the landing page's one dark band. */
function SdkCard() {
  return (
    <Link className="product-card product-card--sdk dx-tile" to="/docs/sdk">
      <h2 className="product-card-title">SDKs</h2>
      <p>Build igni into your own software. Six packages for Python and TypeScript, with the full reference.</p>
      <code>pip install igni-client</code>
      <span className="product-card-foot">
        Python and TypeScript <ArrowRightIcon size={16} />
      </span>
    </Link>
  )
}

/** The SDK pages, methods and models that match a search. */
function SdkHits({ hits }: { hits: ReturnType<typeof searchSdk> }) {
  return (
    <div className="docs-category-section">
      <div>
        <h2 className="doc-category-title">SDK</h2>
        <p className="docs-muted">Pages, methods and models</p>
      </div>
      <ul className="sdk-hits" aria-label="SDK search results">
        {hits.map((hit) => (
          <li key={hit.path}>
            <Link to={hit.path} className="sdk-hit">
              <span className="sdk-hit-title">{hit.title}</span>
              <span className="docs-muted sdk-hit-context">{hit.context}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function DocsPage() {
  useDocumentTitle('Documentation', 'Documentation for igni, per package: core, the app, the server, Fleet, DocChain, CodeIndex and the SDKs.')
  useLean('.docs-home')
  const [query, setQuery] = useState('')

  const matches = useMemo(() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    return DOCS.filter(
      (d) => d.title.toLowerCase().includes(q) || d.description.toLowerCase().includes(q),
    )
  }, [query])
  const sdkHits = useMemo(() => searchSdk(query, 12), [query])

  const searching = query.trim().length > 0

  return (
    <main className="docs-home">
      <header className="docs-hero">
        <h1>Documentation</h1>
        <p>Pick a product, or search across all of them.</p>
        <TextInput
          leadingVisual={SearchIcon}
          aria-label="Search documentation"
          placeholder="Search documentation"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="docs-search"
        />
      </header>

      {!searching ? (
        <section className="ap-band docs-shelf" aria-label="Products">
          <div className="product-grid">
            {PACKAGES.map((pkg) => (
              <PackageCard key={pkg.slug} pkg={pkg} />
            ))}
            <SdkCard />
          </div>
        </section>
      ) : matches.length === 0 && sdkHits.length === 0 ? (
        <Blankslate spacious>
          <Blankslate.Visual><BookIcon size={24} /></Blankslate.Visual>
          <Blankslate.Heading>No results found</Blankslate.Heading>
          <Blankslate.Description>Try a different search term.</Blankslate.Description>
        </Blankslate>
      ) : (
        <div className="docs-public-wrapper docs-categories-stack">
          {matches.length > 0 && (
            <div className="docs-category-section">
              <div>
                <h2 className="doc-category-title">Articles</h2>
                <p className="docs-muted">From every product</p>
              </div>
              <div className="docs-card-grid">
                {matches.map((doc) => (
                  <ArticleCard key={`${doc.package}/${doc.slug}`} to={docHref(doc)} title={doc.title}>
                    {docPackage(doc.package)?.title} · {doc.description}
                  </ArticleCard>
                ))}
              </div>
            </div>
          )}
          {sdkHits.length > 0 && <SdkHits hits={sdkHits} />}
        </div>
      )}
    </main>
  )
}
