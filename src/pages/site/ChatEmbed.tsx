import { AppsIcon, ChevronDownIcon, LockIcon, ServerIcon, ShieldCheckIcon } from '@primer/octicons-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PillTabs } from './Sections'
import { CodeWindow } from './CodeWindow'
import homeLight from '../../assets/chat/home-light.webp'
import homeDark from '../../assets/chat/home-dark.webp'
import approvalLight from '../../assets/chat/approval-light.webp'
import approvalDark from '../../assets/chat/approval-dark.webp'
import filesLight from '../../assets/chat/files-light.webp'
import filesDark from '../../assets/chat/files-dark.webp'
import { darkOnly, useTheme } from '../../theme/theme'
import './media.css'

/* ── igni's chat in your own product ──────────────────────────────
 *
 * `@ignite-ember/chat-react`: igni's chat window as React components,
 * dropped into a host's site as a corner button and panel
 * (`<ChatLauncher>`). The host's backend relays it to the app's igni in
 * Fleet with igni-client's `relay`; the page never connects to igni.
 *
 * Screenshots are of the widget rendered for a made-up host, "ACME"
 * (any address is on `.example`), each in the visitor's own light or
 * dark.
 */

type ShotId = 'home' | 'ask' | 'files'

type Shot = { id: ShotId; label: string; light: string; dark: string; alt: string; caption: string }

const SHOTS: Shot[] = [
  {
    id: 'home',
    label: 'Home',
    light: homeLight,
    dark: homeDark,
    alt: 'The panel of an example product, “ACME assistant, powered by igni”: “Ask ACME anything” with two suggested questions and a message field.',
    caption: 'Your name and your questions, on the panel’s home page.',
  },
  {
    id: 'ask',
    label: 'An ask',
    light: approvalLight,
    dark: approvalDark,
    alt: 'The same panel in a conversation: the person asks to mark the ACME vendor review as needing follow-up, and the agent waits for their go-ahead, “Allow Update document?”, with Allow once, Always allow, Allow similar and Reject.',
    caption: 'An agent’s ask, answered without leaving your page.',
  },
  {
    id: 'files',
    label: 'Files',
    light: filesLight,
    dark: filesDark,
    alt: 'The same panel showing the agent’s files: folders for evidence, policies, scripts and vendors, two files, and a search field.',
    caption: 'Files, workflows and schedules, a menu away from the chat.',
  },
]

// Not a chatbot: what each of the host's users gets is a whole igni of
// their own, in its own Fleet VM, its conversations sealed with that VM's
// key.
const POINTS = [
  {
    icon: <AppsIcon size={20} />,
    title: 'A whole app, not a chatbot',
    desc: 'Conversations with their history, files, a terminal, workflows and schedules, and the asks an agent raises: an assistant app like Claude, inside your product. On a phone it fills the screen.',
  },
  {
    icon: <ServerIcon size={20} />,
    title: 'Isolated, one per user',
    desc: 'Each of your users gets their own igni, in its own VM in Fleet, so no two share a machine. The page talks only to your backend: no igni address or key reaches the browser.',
  },
  {
    icon: <LockIcon size={20} />,
    title: 'Encrypted with its own key',
    desc: 'Every conversation is stored encrypted with its VM’s own key. Erase the VM and the key goes with it, so what it held can never be read again.',
  },
  {
    icon: <ShieldCheckIcon size={20} />,
    title: 'Your rules, your look',
    desc: 'An ask is answered only when your backend says the person may. Your name, colours and fonts dress it, and the parts you do not want stay off.',
  },
]

const EMBED_CODE = `// The page: igni, in a corner of your product.
<ChatLauncher
  chat={{ transport, suggestions: ["Which controls are still open?"] }}
  title="ACME assistant"
/>

// Your backend: this user's own igni, in its own Fleet VM.
const fleet = new Fleet(GATEWAY, { auth: theirSpace })
const igni = await new IgniClient(fleet).connect()
const chat = relay(await igni.sessions.create(), page, {
  sessions: igni.sessions,
  mayApprove: () => person.mayApproveToolCalls,
})`

// The host's own page under the panel, drawn rather than pictured: the
// SDK example's dashboard tiles, in the site's colours, so the panel is
// seen where it lives, in a corner of somebody else's product.
const HOST_TILES = [
  ['Open controls', '12'],
  ['Risks', '34'],
  ['Vendors', '58'],
  ['Assessments', '7'],
  ['Policies', '21'],
  ['Evidence', '140'],
]

export function ChatEmbed() {
  const theme = useTheme()
  const [shown, setShown] = useState<ShotId>('home')
  return (
    <div className="lp-embed">
      <div className="lp-embed-top">
        <div className="lp-embed-switch">
          <PillTabs
            label="The chat panel"
            tabs={SHOTS.map((s) => ({ id: s.id, label: s.label }))}
            active={shown}
            onSelect={setShown}
            idPrefix="lp-embed-tab"
            panelId="lp-embed-panel"
          />
          <p className="lp-embed-caption">{SHOTS.find((s) => s.id === shown)?.caption}</p>
        </div>
        <div className="lp-embed-stage">
          <div className="lp-embed-host" aria-hidden="true">
            <div className="lp-embed-host-bar">ACME</div>
            <div className="lp-embed-host-tiles">
              {HOST_TILES.map(([name, n]) => (
                <div key={name} className="lp-embed-host-tile">
                  <span>{name}</span>
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="lp-embed-panel" role="tabpanel" id="lp-embed-panel" aria-labelledby={`lp-embed-tab-${shown}`}>
            {SHOTS.map((s) => (
              <picture key={s.id} hidden={s.id !== shown}>
                <source media={darkOnly(theme)} srcSet={s.dark} />
                <img src={s.light} alt={s.alt} loading="lazy" decoding="async" />
              </picture>
            ))}
          </div>
          <span className="lp-embed-launcher" aria-hidden="true">
            <ChevronDownIcon size={20} />
          </span>
        </div>
        <div className="lp-embed-side">
          <div className="lp-embed-points">
            {POINTS.map((p) => (
              <div key={p.title} className="lp-sec-card">
                <span className="landing-codeindex-capability-icon" aria-hidden="true">
                  {p.icon}
                </span>
                <h4>{p.title}</h4>
                <p>{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <details className="ap-more">
        <summary>For developers: the code</summary>
        <div className="lp-embed-code">
          <CodeWindow file="your-product.tsx" lang="TypeScript · chat-react" code={EMBED_CODE} />
          <Link className="lp-embed-docs" to="/docs/sdk/chat-react/as-a-site-widget">
            How to embed it &rarr;
          </Link>
        </div>
      </details>
    </div>
  )
}
