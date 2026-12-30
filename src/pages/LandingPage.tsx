import { useRef, useState, type ReactNode } from 'react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import {
  ArrowRightIcon,
  BrowserIcon,
  CloudIcon,
  CodeIcon,
  ContainerIcon,
  DesktopDownloadIcon,
  DeviceDesktopIcon,
  StackIcon,
  TerminalIcon,
  ZapIcon,
  MailIcon,
  BookIcon,
  CheckIcon,
  CircleSlashIcon,
  FileDirectoryIcon,
  KeyIcon,
  LockIcon,
  PackageIcon,
  PeopleIcon,
  PlugIcon,
  SearchIcon,
  ServerIcon,
  ShieldCheckIcon,
  ShieldLockIcon,
  WorkflowIcon,
} from '@primer/octicons-react'
import { IgniLogo, IgniLogoImage } from '../components/IgniLogo'
import { CALENDLY_URL, CONTACT_EMAIL, mailto, CODEINDEX_PRICES, DOCCHAIN_PRICES, FLEET_PRICES, AUTOPILOT_PRICES, MODULE_FROM_PER_SEAT, SEAT_MINIMUM, SHOW_PRICE_ESTIMATOR, perSeatLine, factoryLine, marginalRates, eurSeat } from './site/siteData'

import { SiteFooter, SiteNav } from './site/SiteChrome'
import { CodeWindow } from './site/CodeWindow'
import { PillTabs, SectionHead, StatRow } from './site/Sections'
import { useGlidingPill } from './site/tabMotion'
import { useLean } from './site/lean'
import { Story } from './site/Story'
import { Scenarios } from './site/Scenarios'
import { VideoShelf } from './site/Videos'
import { MobileApp } from './site/MobileApp'
import { CatPillow } from './site/CatPillow'
import { ChatEmbed } from './site/ChatEmbed'
import './landing-shared.css'
import './LandingPage.css'
import './LandingApple.css'
import claimsPlainLight from '../assets/igni-claims-plain-light.png'
import claimsPlainDark from '../assets/igni-claims-plain-dark.png'
import claimsPlainMobileLight from '../assets/igni-claims-plain-mobile-light.png'
import claimsPlainMobileDark from '../assets/igni-claims-plain-mobile-dark.png'
import claimsAppLight from '../assets/igni-claims-app-light.png'
import claimsAppDark from '../assets/igni-claims-app-dark.png'
import claimsAppMobileLight from '../assets/igni-claims-app-mobile-light.png'
import claimsAppMobileDark from '../assets/igni-claims-app-mobile-dark.png'
import claimsChatLight from '../assets/igni-claims-chat-light.png'
import claimsChatDark from '../assets/igni-claims-chat-dark.png'
import extensionZones from '../assets/extension-zones.json'
import { DealEstimator, RateCard } from './site/Pricing'
import { darkOnly, useTheme } from '../theme/theme'


/* ── Static content ──────────────────────────────────────────────── */

const MODULES: {
  id: string
  icon: ReactNode
  name: string
  line: string
  licensed: string
  price: string
  status?: string
  tone?: 'factory' | 'fleet'
}[] = [
  {
    id: 'codeindex',
    icon: <SearchIcon size={22} />,
    name: 'CodeIndex',
    line: 'Answers and reviews from a map of your code',
    licensed: 'Licensed on the developers who use it.',
    price: perSeatLine(CODEINDEX_PRICES, 'developer'),
  },
  {
    id: 'docchain',
    icon: <BookIcon size={22} />,
    name: 'DocChain',
    line: 'A document graph that rebuilds when a source changes',
    licensed: 'Licensed on the people who write and each app. Readers are free.',
    price: perSeatLine(DOCCHAIN_PRICES, 'person'),
  },
  {
    id: 'fleet',
    icon: <ServerIcon size={22} />,
    name: 'Fleet',
    line: 'A cloud agent in an isolated VM for every person and app',
    licensed: 'Per person, with as many apps. Local agents are free.',
    price: perSeatLine(FLEET_PRICES, 'person'),
    tone: 'fleet',
  },
  {
    id: 'factory',
    icon: <WorkflowIcon size={22} />,
    name: 'Factory',
    line: 'Domain models trained on your data, and yours to keep',
    licensed: SHOW_PRICE_ESTIMATOR
      ? `Autopilot, on top: ${eurSeat(marginalRates(AUTOPILOT_PRICES)[0])} a person a year, less at scale.`
      : 'Autopilot, on top: priced on the people whose conversations it learns from.',
    price: factoryLine(),
    tone: 'factory',
  },
]

const SECURITY: { icon: ReactNode; title: string; desc: string }[] = [
  {
    icon: <CircleSlashIcon size={20} />,
    title: 'Works in an isolated network',
    desc: 'Runs on your servers with no route to the internet. In air-gap mode, igni connects nowhere on its own.',
  },
  {
    icon: <LockIcon size={20} />,
    title: 'No route in for Ignite Ember',
    desc: 'Ignite Ember hosts nothing and has no route into your network. Support works only from symptoms and configuration.',
  },
  {
    icon: <PackageIcon size={20} />,
    title: 'Updates on your schedule',
    desc: 'Each release ships as a signed bundle with a software bill of materials. You verify it and decide when to apply it.',
  },
  {
    icon: <KeyIcon size={20} />,
    title: 'Your sign-in and audit trail',
    desc: 'Sign-in through OIDC, SCIM provisioning, roles and an audit trail are in the free, open-source base. SAML sign-in is coming next.',
  },
]

// What survives if the customer stops paying, or Ignite Ember stops.
// Merged from the old Ownership section, which asked the same question.
const GUARANTEES: { title: string; desc: string }[] = [
  {
    title: 'Your models stay yours',
    desc: 'Models the factory delivers, with their dataset and evaluation set, need no licence key and do not expire.',
  },
  {
    title: 'A lapsed licence winds down',
    desc: 'The module runs for 90 days with warnings, then becomes read-only. The base and your models keep running.',
  },
  {
    title: 'Source escrow',
    desc: 'Each paid module\u2019s source goes into verified escrow, set up with your first order and released to you if Ignite Ember stops supporting it.',
  },
]

/* ── What an app adds, on the real app ────────────────────────────
 *
 * Three captures of the real web client against its fixture backend
 * (igni clients/web e2e/landing-shot-extensions.spec.ts), for an
 * illustrative Claims desk app: plain igni, the app's own page open
 * inside igni, and the app at work in a chat. The marks sit on boxes the
 * spec measured with locator.boundingBox(), read from the JSON the spec
 * writes beside the captures (assets/extension-zones.json, copied with
 * them), so a recapture cannot leave the marks behind.
 */
type ShotId = 'plain' | 'app' | 'chat'
type Mark = { n: number; x: number; y: number; w: number; h: number }

type Box = { x: number; y: number; width: number; height: number } | null

function mark(n: number, box: Box): Mark[] {
  return box ? [{ n, x: box.x, y: box.y, w: box.width, h: box.height }] : []
}

const APP_BOXES = extensionZones.app.zones
const CHAT_BOXES = extensionZones.chat.zones

const SHOTS: Record<
  ShotId,
  {
    label: string
    light: string
    dark: string
    mobileLight: string
    mobileDark: string
    alt: string
    marks: Mark[]
  }
> = {
  plain: {
    label: 'Plain igni',
    light: claimsPlainLight,
    dark: claimsPlainDark,
    mobileLight: claimsPlainMobileLight,
    mobileDark: claimsPlainMobileDark,
    alt: 'igni with no app installed: a claims handler attaches a photo of a water-damaged ceiling, and the agent reads the claim file, summarises the damage and cover, and lists three documents missing from the file.',
    marks: [],
  },
  app: {
    label: 'With the Claims desk app',
    light: claimsAppLight,
    dark: claimsAppDark,
    mobileLight: claimsAppMobileLight,
    mobileDark: claimsAppMobileDark,
    alt: 'igni with the Claims desk app: the app has its own entry in the sidebar with an unread count, and its own page open inside igni, a queue of open claims with statuses and assignees beside the detail of one claim with an agent summary and a draft reply.',
    marks: [...mark(1, APP_BOXES.sidebar_app_entry), ...mark(2, APP_BOXES.extension_page_frame)],
  },
  chat: {
    label: 'The app in a chat',
    light: claimsChatLight,
    dark: claimsChatDark,
    mobileLight: claimsChatLight,
    mobileDark: claimsChatDark,
    alt: 'A chat in igni with the Claims desk app: a message from the app about a new claim, the agent calling the app\u2019s claims tool, a card from the app with the claim, the amount over the single-reviewer limit and an Assign button, and the app\u2019s status chip showing four open claims.',
    marks: [
      ...mark(1, CHAT_BOXES.sidebar_app_entry),
      ...mark(3, CHAT_BOXES.extension_message),
      ...mark(4, CHAT_BOXES.json_render_card),
      ...mark(5, CHAT_BOXES.indicator_chip),
    ],
  },
}

const APP_ADDS: { n: number; title: string; desc: string }[] = [
  { n: 1, title: 'An entry in the sidebar', desc: 'With an unread count igni keeps for it.' },
  { n: 2, title: 'Whole pages of its own', desc: 'Any screen your developers build, here a claims queue and one claim\u2019s detail, inside igni and in its theme.' },
  { n: 3, title: 'Messages in a chat', desc: 'Labelled with the app\u2019s name. The agent reads them and answers.' },
  { n: 4, title: 'Cards in a chat', desc: 'Live, with buttons. The model never sees them.' },
  { n: 5, title: 'A status chip', desc: 'Beside igni\u2019s own status, and it opens the app.' },
]

const APP_ADDS_UNSEEN: { title: string; desc: string }[] = [
  { title: 'Tools and agents', desc: 'The agent can call the app\u2019s tools, as it calls claims_get_claim in the chat.' },
  { title: 'Commands and menu entries', desc: 'In the chat box\u2019s / menu.' },
  { title: 'The agent\u2019s instructions and settings', desc: 'A section added to the agent\u2019s prompt, and options an administrator sets.' },
]

function AppZones() {
  const theme = useTheme()
  const [shot, setShot] = useState<ShotId>('app')
  const ids = Object.keys(SHOTS) as ShotId[]
  const row = useRef<HTMLDivElement>(null)
  useGlidingPill(row, shot)
  const shown = new Set(SHOTS[shot].marks.map((m) => m.n))
  return (
    <div className="lp-zones">
      <div ref={row} className="lp-zones-switch" role="group" aria-label="Show igni">
        {ids.map((id) => (
          <button key={id} type="button" aria-pressed={shot === id} onClick={() => setShot(id)}>
            {SHOTS[id].label}
          </button>
        ))}
      </div>
      <div className="lp-zones-shot">
        {ids.map((id) => {
          const s = SHOTS[id]
          return (
            <div key={id} className="lp-zones-view" hidden={id !== shot}>
              <picture>
                <source media={darkOnly(theme, '(max-width: 600px)')} srcSet={s.mobileDark} />
                <source media="(max-width: 600px)" srcSet={s.mobileLight} />
                <source media={darkOnly(theme)} srcSet={s.dark} />
                <img className="lp-zones-img" src={s.light} width={1920} height={1080} alt={s.alt} loading="lazy" decoding="async" />
              </picture>
              <div className="lp-zones-layer" aria-hidden>
                {s.marks.map((m) => (
                  <span
                    key={m.n}
                    className="lp-mark"
                    style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}
                  >
                    <span className="lp-zone-n">{m.n}</span>
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="lp-zones-caption">
        Real igni screens with sample data. The Claims desk is an example app.
      </p>
      <div className="lp-zones-legend">
        <ol>
          {APP_ADDS.map((z) => (
            <li key={z.n} className={shown.has(z.n) ? 'lp-zones-on' : undefined}>
              <span className="lp-zone-n">{z.n}</span>
              <div>
                <strong>{z.title}</strong>
                <p>{z.desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="lp-zones-unseen">
          <span>Also, out of sight:</span>{' '}
          {APP_ADDS_UNSEEN.map((u, i) => (
            <span key={u.title}>
              <strong>{u.title}.</strong> {u.desc}
              {i < APP_ADDS_UNSEEN.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>
      </div>
    </div>
  )
}

/*
 * Extensions, from the igni extensibility docs and the extension-starter
 * walkthrough: a service the organisation runs,
 * plus an extension that every igni installs once an administrator has
 * approved exactly what it adds. CodeIndex and DocChain attach through
 * the same contract. "Remote" means inside the customer's network; igni
 * hosts nothing.
 */
// Real SDK calls, from igni's extension package and the host object model,
// cloud and service-identity docs. The claims-desk names are the example;
// every method and field is igni's own.
//
// Which chat: `ext.host.chat` is the current session of the igni the
// extension runs in, so the person's open chat. A service event names its
// producer (a person or an app) and goes to the extension's handler, which
// decides what to post. A service message goes to the chat its thread names,
// or to the extension's own chat: it starts a run, or waits for the one going.
// igni-client connects from outside, through the Fleet gateway, as a person
// (API key), an app (its own key) or a space (one end user of an app).
const WIRE_HOST_CODE = `ext = IgniExtension("acme.claims")

@ext.on(ext.host.chat.run_completed)
async def check(run: Run) -> None:
    if run.changed_files:
        await ext.host.chat.post("Both claims need a second reviewer.")`

const WIRE_DIRECT_CODE = `agent = igni.host(org_id).agent(Producer.person("marieke"))

await agent.send_message(
    "New claim CL-20431. Assess the damage in the photo.",
    attachments=[Attachment.from_path("damage.jpg")],
    thread="claim:CL-20431",
    title="Claim CL-20431",
)`

const WIRE_EVENT_SEND = `await agent.send_event("claim.created", {"id": "CL-20431"})`

const WIRE_EVENT_CODE = `@ext.on_service_event("claim.created")
async def new_claim(event: ServiceEvent) -> None:
    claim = await claims.get(event.payload["id"])
    if claim.amount < 1_000:
        return  # small claims are settled without an agent

    chat = await ext.host.sessions.create(title=f"Claim {claim.id}")
    await ext.host.sessions.chat(chat.session_id).post(
        f"Claim {claim.id} needs a first reply. Use the claims tools."
    )`

/** The four ways an app reaches igni, one shown at a time. */
type WireLane = 'host' | 'message' | 'event' | 'client'
const WIRE_LANES: { id: WireLane; label: string }[] = [
  { id: 'host', label: 'Extension ↔ igni backend' },
  { id: 'message', label: 'Extension’s backend service → agent' },
  { id: 'event', label: 'Extension’s backend service → extension' },
  { id: 'client', label: 'Your code → igni in Fleet' },
]

/** What each part of the diagram is: shown in a tooltip on hover or focus. */
const WIRE_TIPS: Record<string, { title: string; text: string }> = {
  app: { title: 'igni app', text: 'igni’s front end on the person’s device: the window for chats, approvals and extension pages. It does no agent work. It starts the igni backend on the device, or attaches to one already running.' },
  page: { title: 'Extension’s page', text: 'The extension’s own screen, if it has one: a web page in a sandboxed frame inside the igni app. It works with an igni backend on the device only; not yet in Fleet.' },
  process: { title: 'Extension’s process', text: 'The extension’s code, usually Python (igni-extension). The igni backend starts it beside itself in an OS sandbox. It gives the agent tools, reacts to what happens in igni, and handles events from its backend service.' },
  backend: { title: 'igni backend', text: 'The agent itself: it runs the sessions, calls the models and tools, and starts the extension’s process. A person can have one on their device, in Fleet, or both.' },
  server: { title: 'igni server', text: 'Run by your organisation, in its own cloud or data centre; Ignite Ember hosts nothing. Sign-in for people and apps, and approval of extension backend services. It is also the post office: it holds the messages and events a backend service sends, up to 14 days, until they are collected (D, E). It hands out the extensions switched on for each group.' },
  gateway: { title: 'Fleet gateway', text: 'The way into Fleet: it checks who is calling, has the VM woken if it is asleep, and connects the call to the igni backend in it.' },
  vmBackend: { title: 'igni backend, in Fleet', text: 'The same igni backend, in a VM of its own: a person’s or an app’s. There is no igni app in front of it yet; programs reach it with igni-client (4).' },
  vmProcess: { title: 'Extension’s process, in Fleet', text: 'Started by the igni backend in the VM, as on a device. In an app’s VM it acts as the app, not as a person.' },
  service: { title: 'Extension’s backend service', text: 'The extension’s backend (igni-service), run in your organisation’s own cloud or data centre like igni, with its own key, approved by a super admin. It uploads the extension to igni server, and sends messages and events for people’s and apps’ agents (2, 3).' },
  code: { title: 'Your other code', text: 'Any other program (igni-client): a script, a backend, CI. It drives one igni backend: in Fleet through the gateway, as a person (their API key), as an app, or as one of an app’s users; or one on the same machine.' },
  A: { title: 'A · igni app ↔ igni backend', text: 'A local connection, with a token, on the same device only.' },
  B: { title: 'B · the page in the igni app', text: 'The igni app shows the page in a sandboxed frame. The page’s calls to igni go through the window, which forwards them under the extension’s name.' },
  C: { title: 'C · page → process', text: 'There is no direct line. The page calls its process’s tools (bridge.rpc): through the window (B, A), and the igni backend passes the call on to the process, checking it is allowed.' },
  D: { title: 'D · the igni backend pulls its mail', text: 'The igni backend on the device asks igni server for its messages and events, about once a minute, with the person’s session. Nothing connects in to the device.' },
  E: { title: 'E · the gateway pulls for Fleet', text: 'The gateway asks igni server for the items of an igni backend in Fleet, has the VM woken, and hands them over. If a person has igni on the device and in Fleet, an item normally reaches only the one that asks first.' },
  F: { title: 'F · extension → its backend service', text: 'The page (bridge.service) and the process (ext.service) call the backend service directly, as the signed-in person (in an app’s VM, as the app), with a ten-minute token the igni backend gets for it. The process’s sandbox lets it reach only that service and the hosts its manifest declares (macOS, Linux). From Fleet, a service on your internal servers is reachable only if Fleet’s network configuration lists it.' },
  r1: { title: '1 · the host API', text: 'The extension sees what happens in the igni backend and acts in it: a run finishing, a chat to post in. The process uses ext.host; the page reaches it through the window (B). Only what an administrator granted.' },
  r2: { title: '2 · a message for the agent', text: 'The backend service posts it to igni server, which holds it until it is collected (D or E). It ends at the igni backend (2), which posts it in the chat for the agent. No reply comes back to the backend service.' },
  r3: { title: '3 · an event for the extension', text: 'It travels as a message does: to igni server, collected by D or E. It ends at the extension’s process (3), whose handler decides what to do; igni posts nothing on its own.' },
  r2end: { title: '2 · a message arrives here', text: 'The igni backend posts it in the chat its thread names, or the extension’s own chat, exactly as sent, and the agent works on it. No extension code runs. Same road as 3 until here.' },
  r3end: { title: '3 · an event arrives here', text: 'The igni backend hands it to the extension’s process, to its handler for that event type. The handler decides what to do; igni posts nothing on its own. Same road as 2 until here.' },
  r4: { title: '4 · your code → an igni backend in Fleet', text: 'A live conversation through the gateway: your code opens a session, asks, and gets the answer back.' },
}

/**
 * Where each piece runs, and which talks to which, drawn as an
 * architecture diagram: the person's device, the organisation's network
 * (igni server, Fleet and a VM in it), and the extension maker's servers.
 * Every part explains itself in a tooltip on hover or focus; a numbered
 * route also opens its tab below.
 */
function WireMap({ onPick }: { onPick: (lane: WireLane) => void }) {
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null)
  const figure = useRef<HTMLElement>(null)
  /** Hover and focus show the part's tooltip, placed above it. */
  const tipFor = (id: string) => {
    const show = (e: { currentTarget: SVGGElement }) => {
      const box = figure.current?.getBoundingClientRect()
      const r = e.currentTarget.getBoundingClientRect()
      // Centred above the part, but kept inside the figure near its edges.
      const half = Math.min(170, box ? box.width / 2 : 170)
      if (box) setTip({ id, x: Math.min(Math.max(r.left + r.width / 2 - box.left, half), box.width - half), y: r.top - box.top })
    }
    const hide = () => setTip((t) => (t?.id === id ? null : t))
    return {
      tabIndex: 0,
      'data-tip': id,
      'aria-label': `${WIRE_TIPS[id].title}: ${WIRE_TIPS[id].text}`,
      onMouseEnter: show,
      onFocus: show,
      onMouseLeave: hide,
      onBlur: hide,
    }
  }
  /** An icon tile centred on (x, y), with its name and a line under it, or beside it. */
  const tile = (
    id: string,
    x: number,
    y: number,
    icon: ReactNode,
    name: string,
    sub: string,
    opts: { igni?: boolean; left?: boolean } = {},
  ) => (
    <g className="lp-arch-node" {...tipFor(id)}>
      <rect x={x - 28} y={y - 28} width={56} height={56} rx={14} className={`lp-arch-tile${opts.igni ? ' lp-arch-tile--igni' : ''}`} />
      <g transform={`translate(${x - 12} ${y - 12})`} className={opts.igni ? 'lp-arch-icon lp-arch-icon--igni' : 'lp-arch-icon'}>
        {icon}
      </g>
      {opts.left ? (
        <>
          <text x={x - 38} y={y - 2} textAnchor="end" className="lp-arch-name">{name}</text>
          <text x={x - 38} y={y + 15} textAnchor="end" className="lp-arch-sub">{sub}</text>
        </>
      ) : (
        <>
          <text x={x} y={y + 46} textAnchor="middle" className="lp-arch-name">{name}</text>
          <text x={x} y={y + 62} textAnchor="middle" className="lp-arch-sub">{sub}</text>
        </>
      )}
    </g>
  )
  /** A boundary: a dashed area with an icon and a title. */
  const area = (
    x: number,
    y: number,
    w: number,
    h: number,
    icon: ReactNode | null,
    title: string,
    inner = false,
    right = false,
    group = false,
  ) => (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={16}
        className={`lp-arch-area${inner ? ' lp-arch-area--inner' : ''}${group ? ' lp-arch-area--group' : ''}`}
      />
      {icon && (
        <g transform={`translate(${x + 14} ${y + 13})`} className="lp-arch-area-icon">
          {icon}
        </g>
      )}
      <text x={right ? x + w - 16 : x + (icon ? 38 : 16)} y={y + 26} textAnchor={right ? 'end' : 'start'} className="lp-arch-area-title">
        {title}
      </text>
    </g>
  )
  /** A lettered tag on a link. */
  const tag = (x: number, y: number, letter: string) => (
    <g className="lp-arch-tag" {...tipFor(letter)}>
      <rect x={x - 10} y={y - 10} width={20} height={20} rx={4} />
      <text x={x} y={y + 4} textAnchor="middle">{letter}</text>
    </g>
  )
  /** A numbered route, or (small) where it ends. Its tooltip says what it is; the legend under the diagram opens its tab. */
  const badge = (x: number, y: number, n: number, end = false) => (
    <g className={end ? 'lp-map-badge lp-map-badge--end' : 'lp-map-badge'} {...tipFor(end ? `r${n}end` : `r${n}`)}>
      <circle cx={x} cy={y} r={end ? 9 : 11} />
      <text x={x} y={y + 4} textAnchor="middle">{n}</text>
    </g>
  )
  const arrow = { markerEnd: 'url(#lp-arch-arrow)' }
  const both = { markerStart: 'url(#lp-arch-arrow)', markerEnd: 'url(#lp-arch-arrow)' }
  const shown = tip ? WIRE_TIPS[tip.id] : null
  return (
    <figure className="lp-map" ref={figure}>
      <div className="lp-map-scroll" onScroll={() => setTip(null)}>
        <svg
          viewBox="0 0 1100 560"
          role="group"
          aria-label="Where the parts run, and how they connect: the person's device, and your organisation's cloud or data centre with igni and your services in it. Each part describes itself."
        >
          <defs>
            <marker id="lp-arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="lp-map-head" />
            </marker>
          </defs>

          {area(20, 20, 380, 520, <DeviceDesktopIcon size={16} />, 'The person’s device')}
          {area(430, 20, 650, 520, <CloudIcon size={16} />, 'Your organisation’s cloud or data centre · can be air-gapped')}
          {area(442, 52, 324, 476, <ShieldLockIcon size={16} />, 'igni', false, false, true)}
          {area(452, 236, 280, 290, <ContainerIcon size={16} />, 'Fleet', true)}
          {area(468, 376, 244, 140, null, 'A person’s or an app’s VM', true, true)}
          {area(782, 52, 286, 476, <StackIcon size={16} />, 'Your services', false, false, true)}

          {/* Links first, so the tiles sit on top of them. */}
          <line x1={310} y1={186} x2={310} y2={300} className="lp-map-link" {...both} />
          <line x1={128} y1={112} x2={282} y2={112} className="lp-map-link" {...both} />
          <line x1={128} y1={330} x2={282} y2={330} className="lp-map-link" {...both} />
          <line x1={568} y1={446} x2={632} y2={446} className="lp-map-link" {...both} />
          {/* 2 and 3: the backend service posts to igni server */}
          <polyline points="902,200 796,200 796,112 618,112" className="lp-map-link" {...arrow} />
          {/* D and E: the igni backend and the gateway ask igni server; nothing connects in */}
          <polyline points="338,342 416,342 416,126 562,126" className="lp-map-link" {...arrow} />
          <polyline points="618,292 706,292 706,126 618,126" className="lp-map-link" {...arrow} />
          <text x={426} y={226} className="lp-arch-sub">pulls</text>
          <text x={716} y={226} className="lp-arch-sub">pulls</text>
          {/* The gateway into the VM, and 4: your other code through it */}
          <polyline points="902,430 754,430 754,308 618,308" className="lp-map-link" {...arrow} />
          <polyline points="590,328 590,360 540,360 540,418" className="lp-map-link" {...arrow} />
          {/* F: the extension calls its backend service, from the device and from a VM */}
          <polyline points="100,84 100,62 930,62 930,172" className="lp-map-link lp-map-link--dotted" {...arrow} />
          <polyline points="72,330 44,330 44,62 100,62" className="lp-map-link lp-map-link--dotted" />
          <polyline points="688,446 772,446 772,214 902,214" className="lp-map-link lp-map-link--dotted" {...arrow} />

          {tile('page', 100, 112, <BrowserIcon size={24} />, 'Extension’s page', 'its screen, optional')}
          {tile('app', 310, 112, <IgniLogoImage size={24} />, 'igni app', 'front end: the window')}
          {tile('process', 100, 330, <TerminalIcon size={24} />, 'Extension’s process', 'its code')}
          {tile('backend', 310, 330, <IgniLogoImage size={24} />, 'igni backend', 'the agent', { igni: true })}

          {tile('server', 590, 112, <ServerIcon size={24} />, 'igni server', 'sign-in, approvals, mail')}
          {tile('gateway', 590, 300, <ZapIcon size={24} />, 'Fleet gateway', 'has the VM woken', { left: true })}
          {tile('vmBackend', 540, 446, <IgniLogoImage size={24} />, 'igni backend', 'the agent', { igni: true })}
          {tile('vmProcess', 660, 446, <TerminalIcon size={24} />, 'Extension’s process', '')}

          {tile('service', 930, 200, <StackIcon size={24} />, 'Extension’s backend service', 'SDK: igni-service')}
          {tile('code', 930, 430, <CodeIcon size={24} />, 'Your other code', 'SDK: igni-client')}

          {tag(310 + 16, 243, 'A')}
          {tag(205, 112, 'B')}
          {tag(240, 330, 'C')}
          {tag(416, 270, 'D')}
          {tag(706, 270, 'E')}
          {tag(515, 62, 'F')}
          {badge(170, 330, 1)}
          {badge(600, 446, 1)}
          {badge(846, 200, 2)}
          {badge(874, 200, 3)}
          {badge(830, 430, 4)}
          {/* Where 2 and 3 end: a message at the igni backend, an event at the extension's process */}
          {badge(336, 304, 2, true)}
          {badge(126, 304, 3, true)}
          {badge(566, 420, 2, true)}
          {badge(686, 420, 3, true)}
        </svg>
      </div>
      {tip && shown && (
        <div className="lp-arch-tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>
          <strong>{shown.title}</strong>
          <span>{shown.text}</span>
        </div>
      )}
      <figcaption className="lp-map-legend">
        <span className="lp-map-hint">Hover over any part, letter or number to see what it is. Open a route below.</span>
        {WIRE_LANES.map((l, i) => (
          <button key={l.id} type="button" className="lp-map-legend-item" onClick={() => onPick(l.id)}>
            <span className="lp-map-legend-n">{i + 1}</span> {l.label}
          </button>
        ))}
      </figcaption>
    </figure>
  )
}

const WIRE_CLIENT_CODE = `# as the app, with its own key
auth = App("claims-desk", server=IGNI_URL, key_file="claims.pem")
# or as a person, with the API key they made on the portal:
# auth = Person.from_api_key("igpak1.…", server=IGNI_URL)

gateway = Fleet(GATEWAY_URL, auth=auth)

async with IgniClient(gateway) as igni:
    session = await igni.sessions.create()
    reply = await session.ask(
        "Draft the assessment for CL-20431.", approve=False
    )
    await claims.save_draft("CL-20431", reply.text)`

const EXTENSION_STEPS: { icon: ReactNode; title: string; desc: string }[] = [
  {
    icon: <PlugIcon size={18} />,
    title: 'Build',
    desc: 'Written with the igni SDKs. An app can add a sidebar page, tools, agents, slash commands and settings.',
  },
  {
    icon: <ShieldCheckIcon size={18} />,
    title: 'Approve',
    desc: 'An administrator sees what the app adds and the folders it may write to, checks its signing key thumbprint and approves it.',
  },
  {
    icon: <PeopleIcon size={18} />,
    title: 'Installed',
    desc: 'Every signed-in igni in the organisation installs it. Nobody installs anything by hand.',
  },
]

// Six questions. Cost and "does anything leave" are answered in their
// own sections; repeating them here made the FAQ the longest section.
// The base-model question is the objection a security reviewer raised:
// where the open-weight base model comes from, and who can vouch for it.
const OBJECTIONS: { q: string; a: string }[] = [
  {
    q: 'We already use a cloud AI assistant. Why add igni?',
    a: 'Copilot, Cursor, Claude Code and Amazon Q run in their vendors\u2019 clouds, so an air-gapped network cannot use them. Where cloud is allowed, the bill grows with use: Uber spent its full-year AI budget in four months, at $500\u20132,000 per engineer a month (Fortune, 26 May 2026), and a rented model adds to the ICT concentration risk DORA asks you to assess. igni runs inside your network, with no outbound connections in air-gap mode, for a flat annual fee.',
  },
  {
    q: 'Is it production-ready? You are an early-stage company.',
    a: 'Ignite Ember is an early-stage Dutch company. The platform, CodeIndex, DocChain, Fleet and the factory pipeline are built, and SAML sign-in is coming next. igni is software you run, not a service we host, so like PostgreSQL there is no service to certify: it runs inside your own certified estate, and it is assessed as a product under the EU Cyber Resilience Act. The annual order lapses if the pilot fails its criteria, production accreditation is refused, or a serious security finding in igni is not fixed.',
  },
  {
    q: 'igni\u2019s models are built on a Chinese base model. Can we use them?',
    a: 'igni 1.0 is tuned from Qwen, Alibaba\u2019s open-weight models, released under Apache-2.0. The weights run entirely inside your network, make no outbound connections, and you can inspect them. Because igni works on open-weight models, the base can be matched to your policy: where a Chinese base is not acceptable, a European or other open-weight model can be used instead, and the factory can tune it on your data. Ignite Ember has not yet released a tuned model on a European base.',
  },
  {
    q: 'Do we have to buy Fleet to use agents?',
    a: 'No. Every person gets an agent in the igni app and CLI, running on their own machine, free under Apache-2.0. Fleet is for cloud agents: one per person or app, each in an isolated VM on your servers, always on and reachable by your systems. Add it when agents need to keep working with the laptop closed, or when your apps need agents of their own.',
  },
  {
    q: 'What if Ignite Ember stops supporting igni?',
    a: 'The base is Apache-2.0. Models built by the factory carry no key and no expiry. The paid modules\u2019 source goes into verified escrow with your first order and is released to you if support stops. The security pack includes an exit-test runbook.',
  },
  {
    q: 'What hardware do we need?',
    a: 'igni 1.0 comes in two sizes. The 4B runs on a laptop or a small GPU. The 27B serves a department from one data-centre GPU, on servers you own or on dedicated GPUs you rent, and Ignite Ember\u2019s sizing model estimates about 200 heavy users per GPU for it. The load test in your pilot replaces that estimate with a measurement.',
  },
]

/* ── Component ───────────────────────────────────────────────────── */

export function LandingPage() {
  useLean('.ap')
  const [wire, setWire] = useState<WireLane>('host')
  useDocumentTitle(
    'The agentic platform for AI-driven enterprises',
    'igni is the agentic platform that runs inside your network, on your own servers and encrypted with your own keys, air-gapped if you want. Ignite Ember hosts nothing and has no route into your network. The base is free under Apache-2.0, and paid modules are annual licences with nothing metered.',
  )
  return (
    <main className="landing landing--main lp ap">
      <SiteNav home />

      {/* ── Hero ────────────────────────────────────────── */}
      <section className="landing-hero lp-hero">
        <h2>
          The agentic platform&nbsp;for{' '}
          <span className="landing-hero-gradient">AI-driven enterprises</span>
        </h2>
        <p className="landing-hero-sub">
          On your own servers, encrypted with your own keys. Agents for every team, and
          models trained on your data, which no AI vendor sees, Ignite Ember included.
        </p>

        <div className="lp-hero-cta">
          <a
            href={CALENDLY_URL}
            className="landing-btn-primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            Schedule a call
          </a>
          <a href="#videos" className="landing-btn-secondary">
            Watch the film
          </a>
        </div>
        <CatPillow />
      </section>

      {/* ── What igni is: the cloud, then the clients ───── */}
      <Story />

      {/* ── What it promises ──────────────────────────────
       *
       * The four things that hold for every team: where it runs, what
       * leaves, who owns the result, and who it is for. Prices and the
       * CodeIndex evaluation have their own sections.
       */}
      <StatRow
        stats={[
          { value: 'Your network', label: 'Air-gapped, or on dedicated GPUs you rent.' },
          { value: '0', label: 'Outbound connections of its own in air-gap mode.' },
          { value: 'Yours', label: 'Models built from your data have no licence key and no expiry.' },
          { value: 'Every team', label: 'One installation serves every person and every app.' },
        ]}
      />

      {/* ── Videos ────────────────────────────────────────
       *
       * Right under the promises: a visitor who would rather watch than
       * read gets igni as a whole in three minutes, then each module in
       * under four, before the detail starts. The overview on top, then
       * the explainers; the developer cuts send newcomers back to them
       * anyway.
       */}
      <section id="videos" className="landing-section lp-center">
        <SectionHead label="Watch" title="igni in three minutes.">
          Then DocChain and Fleet, each explained for leaders and for developers.
        </SectionHead>
        <VideoShelf />
      </section>

      {/* ── In practice ─────────────────────────────────── */}
      <div className="ap-band">
      <section id="in-practice" className="landing-section lp-center">
        <SectionHead label="In practice" title="One installation. Every team.">
          Start with one engineering team. Add risk, operations and legal later. The data,
          the agents and the results stay on your servers.
        </SectionHead>
        <Scenarios />
      </section>
      </div>

      {/* ── Security & continuity ───────────────────────── */}
      <section id="security" className="landing-section lp-center">
        <SectionHead label="Security & continuity" title={<>Built for isolated networks.<br /> And for your exit plan.</>}>
          Your security team receives a pack to check all of this before the first workshop.
        </SectionHead>
        <div className="lp-sec-grid">
          {SECURITY.map((s) => (
            <div key={s.title} className="lp-sec-card">
              <div className="landing-codeindex-capability-icon">{s.icon}</div>
              <h4>{s.title}</h4>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
        {/* Said here, not only in the FAQ: a CISO looks for it in this
            section, and its absence reads as something hidden. */}
        <p className="lp-note">
          igni hosts nothing, so like PostgreSQL there is no service to certify: it runs
          inside your own certified estate. It is assessed as a product under the EU Cyber
          Resilience Act: SBOMs and vulnerability scanning today, signed images and build
          provenance in build, and ISO 27001 for the build and release process planned.
        </p>
        <p className="lp-note">
          In the pack: the egress test, the SBOM, a network diagram, an exit-test runbook and
          our compliance self-assessment. No DPA is needed, because Ignite Ember never
          processes your data.
        </p>
        <div className="lp-hero-cta">
          <a href={mailto('Request: igni security pack')} className="landing-btn-secondary" title={CONTACT_EMAIL}>
            <MailIcon size={16} /> Request the security pack
          </a>
        </div>
        <h4 className="lp-subhead">
          If you stop paying, or Ignite Ember stops
          <span>These terms support a DORA exit plan.</span>
        </h4>
        <div className="lp-guarantees">
          {GUARANTEES.map((g) => (
            <div key={g.title} className="lp-guarantee">
              <CheckIcon size={16} />
              <div>
                <strong>{g.title}</strong>
                <p>{g.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── The app and its extensions ─────────────────── */}
      {/* One section, not two. The app had a section of its own with a
          coding screenshot, which made the page read as a developer tool
          again; the claims screens below show the same app, first on its
          own and then with an app built into it. */}
      <div className="ap-band">
      <section id="extensions" className="landing-section lp-center">
        <SectionHead label="The app" title={<>Where your people work.<br /> With your own apps inside.</>}>
          Your developers or your integrator can build apps into igni, such as a claims
          desk. An administrator approves each one before anyone receives it.
        </SectionHead>

        {/* The download page picks the latest release's installer for the
            visitor's platform. */}
        <div className="lp-hero-cta lp-app-cta">
          <a href="/download" className="landing-btn-primary">
            <DesktopDownloadIcon size={16} /> Download the app
          </a>
        </div>
        <p className="lp-note">
          Everyone works in the igni desktop app, and developers can also use a CLI. Each
          app you build runs on your servers.
        </p>

        <AppZones />

        <div className="lp-ext">
          {/* The approval as an administrator sees it. Illustration: the
              app and the thumbprint are made up. */}
          <div className="lp-ext-visual">
            <span className="lp-illustrative">Illustration</span>
            <div className="lp-mock lp-ext-approve">
              <div className="lp-mock-bar">
                <ShieldCheckIcon size={14} /> Portal · Services · Claims desk
              </div>
              <div className="lp-mock-body">
                <span className="lp-ext-approve-title">This app would add:</span>
                <ul>
                  <li>A page in the sidebar</li>
                  <li>4 tools and 1 agent</li>
                  <li>Write access to <code>claims/</code></li>
                </ul>
                <span className="lp-ext-thumb">Signing key thumbprint 3f:a9:…:c2</span>
                <span className="lp-ext-approve-btn">
                  <CheckIcon size={12} /> Approve for the organisation
                </span>
              </div>
            </div>
          </div>

          <div className="lp-ext-text">
            <ol className="lp-ext-steps">
              {EXTENSION_STEPS.map((x, i) => (
                <li key={x.title}>
                  <span className="lp-ext-step-icon">{x.icon}</span>
                  <div>
                    <strong>
                      {i + 1}. {x.title}
                    </strong>
                    <p>{x.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* How an app talks to igni, from the igni extensibility, host
            object model and cloud docs and the service / extension / client
            SDK READMEs. Four lanes, each explicit: the
            extension acting in the app through the host API; the service
            talking to igni directly (igni posts exactly what it sends); and the
            service handing an event to the extension, which acts through the
            host API (igni posts nothing on its own); and your own code
            driving an igni in Fleet from outside, through the gateway. */}
        <details className="ap-more">
          <summary>For developers: how an app talks to igni</summary>
        <div className="lp-wire">
          <h4>How an app talks to igni</h4>
          <p className="lp-wire-intro">
            An app has up to two parts: an <strong>extension</strong>, which runs with the
            person&rsquo;s igni (a page in the igni app, and a process beside the igni backend), and
            the <strong>extension&rsquo;s backend service</strong>: your backend on your own
            servers, registered with igni as that extension&rsquo;s service, with its own key
            (<code>igni-service</code>). Any other code of yours reaches igni with{' '}
            <code>igni-client</code>, as a person or as an app (the last tab).
          </p>
          <WireMap onPick={setWire} />
          <PillTabs
            label="How an app talks to igni"
            tabs={WIRE_LANES.map((l) => ({ id: l.id, label: l.label }))}
            active={wire}
            onSelect={setWire}
            idPrefix="lp-wire-tab"
            panelId="lp-wire-panel"
          />
          <div className="lp-wire-panel" role="tabpanel" id="lp-wire-panel" aria-labelledby={`lp-wire-tab-${wire}`}>
          <div className="lp-wire-lane" data-lane="host" hidden={wire !== 'host'}>
            <div className="lp-wire-node">
              <strong>Your app&rsquo;s extension</strong>
              <span>its page in igni, and its process beside it</span>
            </div>
            <div className="lp-wire-link">
              <span>Host API</span>
              <code>ext.host</code>
            </div>
            <div className="lp-wire-node lp-wire-node--igni">
              <strong>igni backend</strong>
              <span>on the person&rsquo;s device, or in Fleet</span>
            </div>
            <p>
              Your extension, its page or its process, sees what happens in igni, such as
              a session opening or an agent finishing a run, and can act on it: open a page,
              show a card or post a message under its own name. It reaches only the parts
              an administrator granted. The extension&rsquo;s backend service is not involved.
              With the igni backend in Fleet only the process runs; pages need it on the device.
            </p>
            <div className="lp-wire-demo">
              <CodeWindow file="claims_extension.py" lang="Python · igni-extension" code={WIRE_HOST_CODE} />
              <div className="lp-wire-result">
                <span className="lp-wire-result-label">What the person sees · illustration</span>
                <div className="lp-mock lp-wire-chat">
                  <div className="lp-mock-bar">
                    <IgniLogo size={14} /> Marieke&rsquo;s chat, open in igni
                  </div>
                  <div className="lp-mock-body">
                    <p className="lp-wire-msg">
                      Updated CL-20418 and CL-20421 with the water-damage assessment.
                    </p>
                    <span className="lp-wire-meta">
                      <CheckIcon size={12} /> Run finished · 2 files changed
                    </span>
                    <div className="lp-wire-ext-msg">
                      <span className="lp-wire-badge">
                        <FileDirectoryIcon size={12} /> Claims desk
                      </span>
                      <p>Both claims need a second reviewer.</p>
                    </div>
                    <p className="lp-wire-msg">I have asked Jeroen to review both claims.</p>
                  </div>
                </div>
                <p className="lp-wire-note">
                  <strong>Which chat?</strong> No chat ID is needed: the extension runs in the
                  person&rsquo;s igni, so <code>ext.host.chat</code> is the chat they have
                  open. The message is labelled with the extension&rsquo;s name, and the agent
                  answers it.
                </p>
              </div>
            </div>
          </div>
          <div className="lp-wire-lane" data-lane="message" hidden={wire !== 'message'}>
            <div className="lp-wire-node">
              <strong>Your extension&rsquo;s backend service</strong>
              <span>on your servers, registered with igni</span>
            </div>
            <div className="lp-wire-link">
              <span>igni SDK</span>
              <code>send_message</code>
            </div>
            <div className="lp-wire-node lp-wire-node--fleet">
              <strong>The person&rsquo;s agent</strong>
              <span>in Fleet, or on their desktop</span>
            </div>
            <p>
              The extension&rsquo;s backend service talks to igni directly, with its own key.
              It sends a message with files, opens a
              chat or queues work for a person&rsquo;s or an app&rsquo;s agent, and igni
              posts exactly what it sent, whether or not anybody is watching. No extension
              code runs. The agent&rsquo;s answer stays in the person&rsquo;s chat; the
              backend service does not get it back.
            </p>
            <div className="lp-wire-demo">
              <CodeWindow file="claims_service.py" lang="Python · igni-service" code={WIRE_DIRECT_CODE} />
              <div className="lp-wire-result">
                <span className="lp-wire-result-label">What the person sees · illustration</span>
                <div className="lp-mock lp-wire-chat">
                  <div className="lp-mock-bar">
                    <IgniLogo size={14} /> Claim CL-20431 · new chat
                  </div>
                  <div className="lp-mock-body">
                    <div className="lp-wire-ext-msg">
                      <span className="lp-wire-badge">
                        <FileDirectoryIcon size={12} /> Claims desk
                      </span>
                      <p>New claim CL-20431. Assess the damage in the photo.</p>
                      <span className="lp-wire-file">damage.jpg</span>
                    </div>
                    <p className="lp-wire-msg">
                      The photo shows water damage to the kitchen floor. I have drafted an
                      assessment for your review.
                    </p>
                  </div>
                </div>
                <p className="lp-wire-note">
                  <strong>Which chat?</strong> The thread decides. The first message for{' '}
                  <code>claim:CL-20431</code> opens a chat with that title, and later ones go
                  back to it. Without a thread, messages go to your extension&rsquo;s own chat. Your
                  extension can see these messages but cannot change them.
                </p>
              </div>
            </div>
          </div>
          <div className="lp-wire-lane" data-lane="event" hidden={wire !== 'event'}>
            <div className="lp-wire-node">
              <strong>Your extension&rsquo;s backend service</strong>
              <span>on your servers, registered with igni</span>
            </div>
            <div className="lp-wire-link">
              <span>igni SDK</span>
              <code>send_event</code>
            </div>
            <div className="lp-wire-node lp-wire-node--igni">
              <strong>Your app&rsquo;s extension</strong>
              <span>inside the person&rsquo;s igni</span>
            </div>
            <p>
              The extension&rsquo;s backend service hands an event to the extension, and the extension decides what
              to do with it through the host API, like any other extension code. igni posts
              nothing on its own.
            </p>
            <div className="lp-wire-demo">
              <div className="lp-wire-codes">
                <CodeWindow file="claims_service.py" lang="Python · igni-service" code={WIRE_EVENT_SEND} />
                <CodeWindow file="claims_extension.py" lang="Python · igni-extension" code={WIRE_EVENT_CODE} />
              </div>
              <div className="lp-wire-result">
                <span className="lp-wire-result-label">What happens · illustration</span>
                <div className="lp-mock lp-wire-chat">
                  <div className="lp-mock-bar">
                    <ServerIcon size={14} /> Fleet · Marieke&rsquo;s agent
                  </div>
                  <div className="lp-mock-body">
                    <ol className="lp-wire-steps">
                      <li>
                        <span className="lp-wire-badge">claim.created</span> CL-20431 reaches
                        the extension; nobody has igni open
                      </li>
                      <li>The extension opens the chat &ldquo;Claim CL-20431&rdquo;</li>
                      <li>It posts the task, and the agent starts</li>
                      <li>
                        <CheckIcon size={12} /> Draft ready for Marieke to review
                      </li>
                    </ol>
                  </div>
                </div>
                <p className="lp-wire-note">
                  <strong>If nothing handles it,</strong> nothing is posted, and the backend
                  service sees the event marked <code>not_handled</code>.
                </p>
              </div>
            </div>
          </div>
          <div className="lp-wire-lane" data-lane="client" hidden={wire !== 'client'}>
            <div className="lp-wire-node">
              <strong>Your code</strong>
              <span>a script, a backend, CI</span>
            </div>
            <div className="lp-wire-link">
              <span>igni SDK</span>
              <code>igni-client</code>
            </div>
            <div className="lp-wire-node lp-wire-node--fleet">
              <strong>An igni in Fleet</strong>
              <span>through the gateway</span>
            </div>
            <p>
              Your code drives an igni from outside, the way the igni app does: it opens
              sessions, sends prompts, follows the answer as it streams and answers
              approvals. The gateway wakes the VM if it is asleep; your code sees a short
              pause, not an error. No extension is needed. Unlike a message from the
              extension&rsquo;s backend service, this is a live conversation: the answer comes back to your code.
            </p>
            <div className="lp-wire-demo">
              <CodeWindow file="claims_backend.py" lang="Python · igni-client" code={WIRE_CLIENT_CODE} />
              <div className="lp-wire-result">
                <span className="lp-wire-result-label">What happens · illustration</span>
                <div className="lp-mock lp-wire-chat">
                  <div className="lp-mock-bar">
                    <ServerIcon size={14} /> Fleet · the Claims desk&rsquo;s igni, or Marieke&rsquo;s
                  </div>
                  <div className="lp-mock-body">
                    <ol className="lp-wire-steps">
                      <li>The gateway wakes that igni&rsquo;s VM from a pause (~30 ms)</li>
                      <li>A new session opens, and the agent works on CL-20431</li>
                      <li>
                        <CheckIcon size={12} /> The draft comes back to your code as{' '}
                        <code>reply.text</code>
                      </li>
                    </ol>
                  </div>
                </div>
                <p className="lp-wire-note">
                  <strong>Whose igni?</strong> The key decides. A person&rsquo;s API key,
                  made on the portal, reaches their igni as them. An app&rsquo;s own key,
                  registered by an administrator, reaches the app&rsquo;s. A space is one
                  end user of your app with an igni of its own; deleting it erases its VM.
                </p>
              </div>
            </div>
          </div>
          </div>
        </div>
        </details>
      </section>
      </div>

      {/* ── igni's chat in your product ───────────────────
       *
       * Right after the app section: an app that wants igni in its own
       * pages, not only igni's window, embeds it (chat-react, in the SDK).
       * What each user gets runs on Fleet.
       */}
      <section id="embed" className="landing-section lp-center">
        <SectionHead label="In your product" title="An igni for each of your users.">
          Not a chatbot. One React component puts a whole assistant app in your product,
          and each person who opens it gets their own, in an isolated Fleet VM.
        </SectionHead>
        <ChatEmbed />
      </section>

      {/* ── igni mobile ───────────────────────────────────
       *
       * After the app, because it is the same app in a person's pocket,
       * and before the price list. The promise is help that is always
       * there; approving is one of the things it does. Not in the stores yet, so the pill says so:
       * "Where something is still on its way, this page says so."
       */}
      <div className="ap-band ap-band--dark">
      <section id="mobile" className="landing-section lp-center">
        <SectionHead
          label="On your phone"
          title={
            <>
              Your own intelligence.
              <br /> Always in your pocket.{' '}
              <em className="lp-pill lp-pill--build">Coming soon</em>
            </>
          }
        >
          It knows your work and runs inside your own network. Whenever you need it, it is
          there to answer, to act, and to ask first when it matters.
        </SectionHead>
        <MobileApp />
      </section>
      </div>

      {/* ── Pricing ─────────────────────────────────────── */}
      <section id="pricing" className="landing-section lp-center">
        <SectionHead label="Pricing" title={<>A flat annual fee per module.<br /> Nothing is metered.</>}>
          The igni base is free. Paid modules are priced on the people who use them, never
          on agents or tokens.
        </SectionHead>

        {/* What each module is, before the calculator asks which ones. */}
        <div id="modules" className="lp-modules-in-pricing">
        <div className="lp-modules">
            {MODULES.map((m) => (
              <article
                key={m.id}
                className={`lp-module${m.status ? ' lp-module--build' : ''}${m.tone ? ` lp-module--${m.tone}` : ''}`}
              >
                <h4>
                  <span className="lp-module-icon">{m.icon}</span>
                  {m.name}
                  {m.status && <em className="lp-pill lp-pill--build">{m.status}</em>}
                </h4>
                <p className="lp-module-line">{m.line}</p>
                <div className="lp-module-foot">
                  <strong>{m.price}</strong>
                  <span>{m.licensed}</span>
                  <a className="lp-module-more" href={`/${m.id}`}>
                    More about {m.name} <ArrowRightIcon size={14} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>

        <p className="lp-note">
          The price per person falls as you grow, and from 3,000 people it is one flat fee.
          People who only read a module&rsquo;s output are not counted. Fleet includes as
          many apps as people.
        </p>

        <p className="lp-hero-note">
          {SHOW_PRICE_ESTIMATOR ? (
            <>
              The base is free under Apache-2.0. Paid modules start at{' '}
              {eurSeat(MODULE_FROM_PER_SEAT)} a person a year, graduated by headcount, from a{' '}
              {SEAT_MINIMUM}-seat minimum; each can be evaluated free for 30 days, or 60 with
              your integrator.
            </>
          ) : (
            <>
              The base is free under Apache-2.0. Paid modules are licensed on the people who
              use them; each can be evaluated free for 30 days, or 60 with your integrator.
            </>
          )}
        </p>

        {SHOW_PRICE_ESTIMATOR ? (
          <>
          <DealEstimator />
          <RateCard termsBelow />
          </>
        ) : (
          <div className="lp-price-ask">
            <p className="lp-note">
              Each licence is a yearly fee in EUR, excluding VAT. Tell us your team and the modules you need, and we&rsquo;ll send a
              quote; your integrator quotes the final price. No licence fee is due until a
              pilot meets the criteria you agree, as set out below.
            </p>
            <div className="lp-hero-cta">
              <a href={CALENDLY_URL} className="landing-btn-primary" target="_blank" rel="noopener noreferrer">
                Schedule a call
              </a>
              <a href={mailto('igni quote')} className="landing-btn-secondary" title={CONTACT_EMAIL}>
                <MailIcon size={16} /> Ask for a quote
              </a>
            </div>
          </div>
        )}
      </section>

      {/* ── How you buy ──────────────────────────────── */}
      {/* After Pricing, so the reader has seen the fee before reading how
          it is waived during a pilot. A four-role review (CIO, procurement,
          integrator, editor, 2026-10-30) moved it here from before Pricing,
          where it followed SDK code with a promise about a fee not yet
          shown. The who-does-what cards moved to For integrators. */}
      <div className="ap-band">
      <section id="start" className="landing-section lp-center">
        <SectionHead label="How you buy" title={<>Try it. Pilot it.<br /> Pay once it works.</>}>
          The licence starts only when the pilot meets criteria you agreed in writing. Every
          clock starts when the software runs, not when the paperwork is done.
        </SectionHead>

        <ol className="lp-path">
          <li className="lp-path-step">
            <span className="lp-path-when">Today</span>
            <h4>Try it</h4>
            <strong className="lp-path-price">Free</strong>
            <p>The Apache-2.0 base with no contract, and every paid module on evaluation.</p>
            <ul className="lp-path-terms">
              <li>
                <strong>How long</strong> 30 days from a module&rsquo;s first run, or 60
                with your integrator.
              </li>
              <li>
                <strong>Who</strong> Up to 25 users, outside production.
              </li>
              <li>
                <strong>If procurement is slow</strong> A bridge of up to 60 days while
                your order moves.
              </li>
              <li>
                <strong>What you sign</strong> Nothing.
              </li>
            </ul>
          </li>
          <li className="lp-path-step lp-path-step--accent">
            <span className="lp-path-when">Up to 90 days from go-live</span>
            <h4>Pilot it</h4>
            <strong className="lp-path-price">No licence fee</strong>
            <p>One department works in production, on your data.</p>
            <ul className="lp-path-terms">
              <li>
                <strong>When it is judged</strong> By day 60, which leaves time to
                object and switch over. The criteria count as met unless you object in
                writing within 10 business days.
              </li>
              <li>
                <strong>What you sign</strong> Written success criteria and the annual
                order, both at the start.
              </li>
              <li>
                <strong>What you pay</strong> No licence fee during the pilot. Your
                integrator bills its work separately.
              </li>
              <li>
                <strong>How you exit</strong> The order lapses and you owe nothing for
                the licence if the criteria are not met, production accreditation is
                refused, or a serious security finding in igni is not fixed.
              </li>
            </ul>
          </li>
          <li className="lp-path-step">
            <span className="lp-path-when">After the pilot</span>
            <h4>Run it</h4>
            <strong className="lp-path-price">Annual licence</strong>
            <p>The modules your pilot proved, for the whole department.</p>
            <ul className="lp-path-terms">
              <li>
                <strong>When it starts</strong> The licence year and the first invoice
                start when the criteria are met.
              </li>
              <li>
                <strong>What you sign</strong> Nothing new. The annual order you signed
                at the start takes effect.
              </li>
              <li>
                <strong>Growing</strong> Add teams, modules and domain models when you
                need them. Your integrator quotes each addition.
              </li>
            </ul>
          </li>
        </ol>
      </section>
      </div>

      {/* ── Objections ──────────────────────────────────── */}
      <section className="landing-section lp-center">
        <SectionHead label="The obvious questions" title="What your committee will ask.">
          Where something is still on its way, this page says so.
        </SectionHead>
        <div className="alt-faq">
          {OBJECTIONS.map((o, i) => (
            <details key={o.q} className="alt-faq-item" open={i === 0}>
              <summary>{o.q}</summary>
              <p>{o.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── Partners ────────────────────────────────────── */}
      {/* One line. The partner terms are not shown here: this page is forwarded to clients, and an SI reviewer
          pointed out that publishing the reseller margin next to the list
          price hands the client's procurement a lever against the
          integrator. */}
      <div className="ap-band">
      <section id="partners" className="landing-section lp-partners">
        <div className="lp-partners-band">
          <div className="lp-partners-text">
            <span className="landing-section-label">For integrators</span>
            <h3>Deliver igni to your clients</h3>
            <p>
              You install igni, take it through your client&rsquo;s accreditation, connect
              identity and CI, and provide first- and second-line support. It runs on
              your client&rsquo;s servers, with no service hosted by Ignite Ember.
            </p>
            <p>
              Ignite Ember supplies the software, the models and signed update bundles,
              and handles third-line support.
            </p>
          </div>
          <div className="lp-partners-gets">
            <span className="lp-partners-gets-label">What you get</span>
            <ul>
              <li>
                <CheckIcon size={16} />
                <span>
                  <strong>60-day evaluations</strong> for your clients, instead of 30.
                </span>
              </li>
              <li>
                <CheckIcon size={16} />
                <span>
                  <strong>A free internal licence</strong> for up to 50 of your people, for
                  demos, testing and learning igni.
                </span>
              </li>
              <li>
                <CheckIcon size={16} />
                <span>
                  <strong>A one-day knowledge transfer</strong> that gets your team ready to
                  install and support igni.
                </span>
              </li>
            </ul>
            <div className="lp-partners-actions">
              <a
                href={CALENDLY_URL}
                className="landing-btn-secondary"
                target="_blank"
                rel="noopener noreferrer"
              >
                Talk to us about partnering
              </a>
              <a href={mailto('igni partnership')} className="landing-btn-secondary" title={CONTACT_EMAIL}>
                <MailIcon size={16} /> Email us
              </a>
            </div>
          </div>
        </div>
      </section>

      </div>

      <SiteFooter home />
    </main>
  )
}
