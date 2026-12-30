import { useMemo } from 'react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useParams, Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import 'highlight.js/styles/github.css'
import {
  Breadcrumbs,
  Stack,
} from '@primer/react'
import { BookIcon } from '@primer/octicons-react'
import { Blankslate } from '@primer/react/experimental'
import {
  articleContent,
  articlesOf,
  CATEGORY_META,
  CATEGORY_ORDER,
  docHrefAt,
  docPackage,
  extractSections,
  overviewArticle,
  resolveVersion,
} from '../docs/docsManifest'
import { VersionBanner, VersionSelector } from '../docs/VersionSelector'
import { markdownComponents } from '../docs/markdownComponents'
import { CodeLanguageProvider } from '../docs/CodeLanguage'
import { rehypeCodeGroups } from '../docs/rehypeCodeGroups'
import { MobileTableOfContents, TableOfContents } from '../docs/DocToc'
import { useLean } from './site/lean'
import { ArticleCard } from '../docs/DocCards'
import { useActiveSectionId } from '../docs/useActiveSectionId'
import './DocsPage.css'

/** Strip the H1 title line from markdown content. */
function stripH1(content: string): string {
  return content.replace(/^# .+\n?/, '')
}

/**
 * `/docs/<package>[/<version>]` — a product's own documentation at a
 * version (the newest when the version segment is omitted or `latest`).
 *
 * A single-page package (Fleet, DocChain, CodeIndex) renders its one
 * article inline here, so its original `/docs/<slug>` URL keeps showing
 * the content. A multi-page package (core, app, server) shows its index:
 * its articles, grouped by category, each a card. The header carries the
 * version selector, and a banner appears when the reader is not on latest.
 */
export function DocPackagePage(props?: { package?: string; version?: string }) {
  const params = useParams<{ package: string; version: string }>()
  const pkgSlug = props?.package ?? params.package
  const rawVersion = props?.version ?? params.version
  const pkg = docPackage(pkgSlug)
  const version = resolveVersion(pkg, rawVersion)
  const overview = overviewArticle(pkgSlug)
  useLean('.docs-page-stack')

  // Hooks must run unconditionally, before the early return below. The
  // single-page body and its table of contents are derived in one memo
  // keyed on the stable URL parts, so the observer sees a stable
  // `sectionIds`.
  const view = useMemo(() => {
    const ov = overviewArticle(pkgSlug)
    const content = ov ? articleContent(pkgSlug, resolveVersion(docPackage(pkgSlug), rawVersion), ov.slug) : ''
    const toc = content ? extractSections(content) : []
    return { toc, sectionIds: toc.map((s) => s.id), body: content ? stripH1(content) : '' }
  }, [pkgSlug, rawVersion])
  const { toc, body } = view
  const activeSectionId = useActiveSectionId(view.sectionIds)
  const articles = useMemo(() => articlesOf(pkgSlug), [pkgSlug])

  useDocumentTitle(
    pkg ? `${pkg.title} — Docs` : 'Documentation',
    pkg?.tagline,
  )

  if (!pkg) {
    return (
      <div className="doc-not-found">
        <Blankslate spacious>
          <Blankslate.Visual><BookIcon size={24} /></Blankslate.Visual>
          <Blankslate.Heading>Documentation not found</Blankslate.Heading>
          <Blankslate.Description>
            There is no documentation package by that name.
          </Blankslate.Description>
          <Blankslate.PrimaryAction href="/docs">Back to docs</Blankslate.PrimaryAction>
        </Blankslate>
      </div>
    )
  }

  // ── Single-page package: render its one article inline ──────────────
  if (overview) {
    return (
      <main className="docs-public-wrapper">
        <div className="doc-article-layout">
          <div className="doc-article-main">
            <Stack gap="normal">
              <Breadcrumbs className="doc-breadcrumbs">
                <Breadcrumbs.Item as={Link} to="/">igni</Breadcrumbs.Item>
                <Breadcrumbs.Item as={Link} to="/docs">Docs</Breadcrumbs.Item>
                <Breadcrumbs.Item selected>{pkg.title}</Breadcrumbs.Item>
              </Breadcrumbs>

              <header className="doc-article-head">
                <h1 className="doc-article-title">{overview.title}</h1>
                <p>{overview.description}</p>
                <VersionSelector pkg={pkg} version={version} rawVersion={rawVersion} article={overview} />
              </header>

              <VersionBanner pkg={pkg} version={version} article={overview} />

              {toc.length > 2 && <MobileTableOfContents sections={toc} />}

              <div className="doc-article-body">
                <CodeLanguageProvider>
                  <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight, rehypeCodeGroups]} components={markdownComponents}>{body}</ReactMarkdown>
                </CodeLanguageProvider>
              </div>
            </Stack>
          </div>

          {toc.length > 2 && (
            <TableOfContents sections={toc} activeSectionId={activeSectionId} />
          )}
        </div>
      </main>
    )
  }

  // ── Multi-page package: an index of its articles ────────────────────
  return (
    <main className="docs-public-wrapper">
      <div className="docs-page-stack">
        <header className="docs-hero">
          <Breadcrumbs className="doc-breadcrumbs">
            <Breadcrumbs.Item as={Link} to="/">igni</Breadcrumbs.Item>
            <Breadcrumbs.Item as={Link} to="/docs">Docs</Breadcrumbs.Item>
            <Breadcrumbs.Item selected>{pkg.title}</Breadcrumbs.Item>
          </Breadcrumbs>
          <h1>{pkg.title}</h1>
          <p>{pkg.tagline}</p>
          <VersionSelector pkg={pkg} version={version} rawVersion={rawVersion} />
          <VersionBanner pkg={pkg} version={version} />
        </header>

        <div className="docs-categories-stack">
          {CATEGORY_ORDER.map((catKey) => {
            const inCat = articles.filter((d) => d.category === catKey)
            if (inCat.length === 0) return null
            const meta = CATEGORY_META[catKey]
            return (
              <div key={catKey} className="docs-category-section">
                <div>
                  <h2 className="doc-category-title">{meta.label}</h2>
                  <p className="docs-muted">{meta.description}</p>
                </div>
                <div className="docs-card-grid">
                  {inCat.map((doc) => (
                    <ArticleCard key={`${doc.package}/${doc.slug}`} to={docHrefAt(doc, version)} title={doc.title}>
                      {doc.description}
                    </ArticleCard>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </main>
  )
}
