import { ArrowRightIcon, MarkGithubIcon, ShieldLockIcon } from '@primer/octicons-react'
import type { ReactNode } from 'react'
import { SectionHead } from './Sections'
import { CodeWindow } from './CodeWindow'
import { MODULES } from './moduleTiles'
import { AtlasLoop } from './AtlasMap'
import { ATLAS_PATH, ATLAS_STATUS } from './siteData'
import desktopLight from '../../assets/igni-claims-plain-light.png'
import desktopDark from '../../assets/igni-claims-plain-dark.png'
import desktopNarrowLight from '../../assets/igni-claims-plain-mobile-light.png'
import desktopNarrowDark from '../../assets/igni-claims-plain-mobile-dark.png'
import phoneWidget from '../../assets/mobile/iphone-home-widget.webp'
import { darkOnly, useTheme } from '../../theme/theme'

/* ── What igni is, in one connected scene ─────────────────────────
 *
 * Atlas stands on top: it runs the whole company on the modules.
 * igni is not a desktop app with extras: modules on the customer's
 * servers, clients in people's hands, and the igni core joining the two.
 * Every module stands on the core and every client hangs from it, so the
 * core is drawn as the bar between them. The whole scene is meant to take
 * about a screen and a half. The drawings are illustrations.
 */

const CORE = [
  { name: 'Agents', href: '/docs/agents-and-orchestration' },
  { name: 'Models', href: '/docs/models-and-the-factory' },
  { name: 'Sign-in and roles', href: '/docs/administering-your-organisation#accounts-organisations-and-roles' },
  { name: 'Audit trail', href: '/docs/permissions-and-safety#the-audit-log' },
  { name: 'MCP plugins', href: '/docs/tools-mcp-and-language-servers#connecting-an-mcp-server' },
]

const SDK_CODE = `ext = IgniExtension("acme.claims")

@ext.on(ext.host.chat.run_completed)
async def check(run: Run) -> None:
    if run.changed_files:
        await ext.host.chat.post(
            "Needs a second reviewer.")`

export function Tile({ kind, name, href, line, pill, children }: {
  kind: string
  name: string
  href: string
  line: string
  pill?: string
  children: ReactNode
}) {
  return (
    <article className={`ap-tile ap-tile--${kind}`}>
      <h4>
        {/* The link covers the tile (its ::after), so the tile needs no second one. */}
        <a href={href}>
          {name} <ArrowRightIcon size={16} />
        </a>
        {pill && <em className="lp-pill lp-pill--build">{pill}</em>}
      </h4>
      <p>{line}</p>
      <div className="ap-tile-art">{children}</div>
    </article>
  )
}

function Wires({ row, count }: { row: 'modules' | 'clients'; count: number }) {
  return (
    <div className={`ap-wires ap-row--${row}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  )
}

export function Story() {
  const theme = useTheme()
  return (
    <div className="ap-band">
      <section id="platform" className="landing-section lp-center ap-story">
        <SectionHead label="The platform" title="From your servers to every screen.">
          The work happens in your own cloud. The igni core carries it to your people and
          your products.
        </SectionHead>

        <div className="ap-scene">
          <div className="ap-scene-label">
            <strong>Your servers</strong>
            <span>GPUs you own, or dedicated GPUs you rent</span>
          </div>
          <Tile kind="atlas" name="Atlas" href={ATLAS_PATH} line="Your whole company on autopilot, with your people in the loop. See where every task started, what changed it and how it got done." pill={ATLAS_STATUS}>
            <AtlasLoop />
          </Tile>
          <Wires row="modules" count={MODULES.length} />
          <div className="ap-row ap-row--modules">
            {MODULES.map((m) => (
              <Tile key={m.name} kind="module" name={m.name} href={m.href} line={m.line}>
                {m.drawing}
              </Tile>
            ))}
          </div>

          <Wires row="modules" count={MODULES.length} />
          <div className="ap-core">
            <strong>
              <a href="https://github.com/ignite-ember/igni-core" target="_blank" rel="noopener noreferrer" aria-label="igni core on GitHub">
                <MarkGithubIcon size={28} />
              </a>
              igni core
            </strong>
            <ul>
              {CORE.map((c) => (
                <li key={c.name}>
                  <a href={c.href}>{c.name}</a>
                </li>
              ))}
            </ul>
            <span>Free and open source</span>
          </div>
          <Wires row="clients" count={3} />

          <div className="ap-row ap-row--clients">
            <Tile kind="desktop" name="Desktop" href="#extensions" line="Chats, files and your own apps, or a CLI.">
              <picture>
                <source media={darkOnly(theme, '(max-width: 600px)')} srcSet={desktopNarrowDark} />
                <source media="(max-width: 600px)" srcSet={desktopNarrowLight} />
                <source media={darkOnly(theme)} srcSet={desktopDark} />
                <img
                  src={desktopLight}
                  width={1920}
                  height={1080}
                  alt="The igni desktop app: a claims handler attaches a photo of a water-damaged ceiling, and the agent reads the claim file and lists what is missing."
                />
              </picture>
            </Tile>
            <Tile kind="phone" name="Mobile" href="#mobile" line="Your agents, always with you." pill="Coming soon">
              <img
                src={phoneWidget}
                width={560}
                height={1120}
                alt="An igni widget on an iPhone asking to run a deployment, with Allow once and Reject buttons."
              />
            </Tile>
            <Tile kind="sdk" name="SDK" href="#embed" line="Your apps in igni, or igni in your product.">
              <CodeWindow file="claims_extension.py" lang="Python" code={SDK_CODE} />
            </Tile>
          </div>
          <div className="ap-scene-label ap-scene-label--below">
            <strong>Your clients</strong>
            <span>
              <ShieldLockIcon size={16} /> Ignite Ember stays outside, with no route in
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
