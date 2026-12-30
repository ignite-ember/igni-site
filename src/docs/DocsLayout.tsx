/**
 * The frame of every documentation page: the site's bar, theme switch and
 * footer, and the landing page's look (LandingApple.css) around the page.
 * A layout route, so moving between pages leaves the frame standing.
 */
import { Outlet } from 'react-router-dom'
import { SiteFooter, SiteNav } from '../pages/site/SiteChrome'
import '../pages/landing-shared.css'
import '../pages/LandingPage.css'
import '../pages/LandingApple.css'
import '../pages/DocsPage.css'

export function DocsLayout() {
  return (
    <div className="landing landing--main lp ap dx">
      {/* The article's own title is the page's h1. */}
      <SiteNav titled />
      <div className="dx-page">
        <Outlet />
      </div>
      <SiteFooter />
    </div>
  )
}
