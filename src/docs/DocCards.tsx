/**
 * The two ways the documentation offers a page: a card in a list, and the
 * previous and next page at an article's foot.
 */
import { Link } from 'react-router-dom'
import { ArrowLeftIcon, ArrowRightIcon } from '@primer/octicons-react'

export function ArticleCard({ to, title, children }: { to: string; title: string; children: React.ReactNode }) {
  return (
    <Link className="doc-card dx-tile" to={to}>
      <h3 className="doc-card-title">{title}</h3>
      <ArrowRightIcon size={16} className="doc-card-arrow" />
      <p>{children}</p>
    </Link>
  )
}

interface Neighbour {
  title: string
  to: string
}

export function PrevNext({ prev, next }: { prev: Neighbour | null; next: Neighbour | null }) {
  if (!prev && !next) return null
  return (
    <nav className="doc-prev-next" aria-label="Previous and next page">
      {prev && (
        <Link to={prev.to}>
          <span><ArrowLeftIcon size={16} /> Previous</span>
          <strong>{prev.title}</strong>
        </Link>
      )}
      {next && (
        <Link to={next.to} className="doc-next">
          <span>Next <ArrowRightIcon size={16} /></span>
          <strong>{next.title}</strong>
        </Link>
      )}
    </nav>
  )
}
