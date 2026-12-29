import { useRef, useState } from 'react'
import { BellIcon, DeviceMobileIcon, LockIcon, ShieldCheckIcon } from '@primer/octicons-react'
import { PillTabs } from './Sections'
import iphoneHomeWidget from '../../assets/mobile/iphone-home-widget.webp'
import iphoneLockAsk from '../../assets/mobile/iphone-lock-ask.webp'
import iphoneApproval from '../../assets/mobile/iphone-approval.webp'
import duoOpenFiles from '../../assets/mobile/duo-open-files.webp'
import duoClosed from '../../assets/mobile/duo-closed.webp'
import ipadLandscapeTerminal from '../../assets/mobile/ipad-landscape-terminal.webp'
import ipadPortraitFiles from '../../assets/mobile/ipad-portrait-files.webp'
import iphoneChat from '../../assets/mobile/iphone-chat.webp'
import iphoneChats from '../../assets/mobile/iphone-chats.webp'
import './media.css'

/* ── igni mobile ──────────────────────────────────────────────────
 *
 * The phone and tablet app, shown on the three shapes it lays itself out
 * for. Screenshots are of the iOS app in Apple's simulators, framed in
 * the device, with a demo project and made-up asks; the app is not in
 * the stores yet, which the section says.
 */

type Device = 'iphone' | 'duo' | 'ipad'

type Shot = { src: string; alt: string; caption: string; shape: 'phone' | 'wide' | 'tall' }

// Each device shows something the others do not: on the iPhone, five in
// a row from locked to open, igni outside the app (a Live Activity asking
// on the Lock Screen, a Home Screen widget) and then in it (the ask, the
// chats a swipe away, a chat); the Duo open and closed; the iPad both ways round.
const DEVICES: { id: Device; label: string; shots: Shot[] }[] = [
  {
    id: 'iphone',
    label: 'iPhone',
    shots: [
      {
        src: iphoneLockAsk,
        shape: 'phone',
        alt: 'An iPhone Lock Screen with an igni Live Activity for a running chat, “Run the test suite”: the cat asking “Can I run Bash: make deploy ENV=staging?” with Allow once and Reject buttons.',
        caption: 'Answer from the Lock Screen',
      },
      {
        src: iphoneHomeWidget,
        shape: 'phone',
        alt: 'An iPhone Home Screen with a large igni widget: the cat asking “Can I run Bash: make deploy ENV=staging?” with Allow once and Reject, and below it what is running, up next and done today.',
        caption: 'A widget that asks on the Home Screen',
      },
      {
        src: iphoneApproval,
        shape: 'phone',
        alt: 'igni on an iPhone asking “Allow run_shell?” to deploy the API to production, with the command, a note that allowing it needs Face ID, and Allow once and Reject buttons at the bottom.',
        caption: 'The ask, allowed with Face ID',
      },
      {
        src: iphoneChats,
        shape: 'phone',
        alt: 'The chats list on an iPhone, opened by swiping the chat to the right: four chats under payments-service, other projects folded away, and Plugins, MCPs and Extensions at the bottom.',
        caption: 'Every chat, a swipe away',
      },
      {
        src: iphoneChat,
        shape: 'phone',
        alt: 'igni on an iPhone answering “what happens when the receiver is down?”: a card of the 7 commands and 3 thoughts it took to read the code, then a one-sentence answer that the sender retries three times with backoff and then drops the event.',
        caption: 'igni reads the code, then answers',
      },
    ],
  },
  {
    id: 'duo',
    label: 'iPhone Duo',
    shots: [
      {
        src: duoOpenFiles,
        shape: 'wide',
        alt: 'igni on an open iPhone Duo: a chat on the left half, where igni answers a planning question, and the project’s files on the right.',
        caption: 'Open: the chat beside your files',
      },
      {
        src: duoClosed,
        shape: 'tall',
        alt: 'igni on a closed iPhone Duo, showing the Inbox on the outer screen: two asks waiting, each with when it expires.',
        caption: 'Closed: the inbox, in one hand',
      },
    ],
  },
  {
    id: 'ipad',
    label: 'iPad',
    shots: [
      {
        src: ipadLandscapeTerminal,
        shape: 'wide',
        alt: 'igni on an iPad in landscape: a chat on the left, where igni answers how to make a webhook retry safe, and a terminal on the right that has printed the project’s webhook code and run its tests, one passed.',
        caption: 'Landscape: the chat beside a terminal, files or the inbox',
      },
      {
        src: ipadPortraitFiles,
        shape: 'tall',
        alt: 'igni on an iPad in portrait, showing a folder of the project’s files: images, audio, a spreadsheet, documents and a PDF.',
        caption: 'Portrait: files that open in place',
      },
    ],
  },
]

const POINTS = [
  {
    icon: <ShieldCheckIcon size={20} />,
    title: 'Signed on the phone',
    desc: 'From the risk tier your organisation sets, a yes takes Face ID or a fingerprint. The key stays in the phone’s secure hardware, and the signed decision is recorded in DocChain.',
  },
  {
    icon: <BellIcon size={20} />,
    title: 'Where you already look',
    desc: 'Notifications, Home Screen and Lock Screen widgets, and a Live Activity for a running chat show what is waiting on you and what is running. Push is off until your administrator turns it on.',
  },
  {
    icon: <LockIcon size={20} />,
    title: 'Managed by your MDM',
    desc: 'Your MDM sets the server and sign-in and can lock settings people cannot change. People sign in through your identity provider, and the app opens only with their face or fingerprint.',
  },
  {
    icon: <DeviceMobileIcon size={20} />,
    title: 'Phone, foldable and tablet',
    desc: 'On a foldable or an iPad the chat sits beside files, the terminal or the inbox. On a phone, everything you tap is within reach of your thumb.',
  },
]

export function MobileApp() {
  const [device, setDevice] = useState<Device>('iphone')
  const current = DEVICES.find((d) => d.id === device) ?? DEVICES[0]
  // The other tabs' screenshots load once the first ones have shown, so
  // switching tabs never shows an empty stage, and a visitor who never
  // scrolls this far never downloads them (~150 KB).
  const warmed = useRef(false)
  const warmTheRest = () => {
    if (warmed.current) return
    warmed.current = true
    for (const d of DEVICES) {
      for (const s of d.shots) {
        const img = new Image()
        img.src = s.src
      }
    }
  }
  return (
    <div className="lp-mobile">
      <PillTabs
        label="Devices"
        tabs={DEVICES.map((d) => ({ id: d.id, label: d.label }))}
        active={device}
        onSelect={setDevice}
        idPrefix="lp-mobile-tab"
        panelId="lp-mobile-panel"
      />
      <div
        className={`lp-mobile-shots lp-mobile-shots--${current.id}`}
        role="tabpanel"
        id="lp-mobile-panel"
        aria-labelledby={`lp-mobile-tab-${current.id}`}
      >
        {current.shots.map((s) => (
          <figure key={s.src} className={`lp-mobile-shot lp-mobile-shot--${s.shape}`}>
            <img src={s.src} alt={s.alt} loading="lazy" decoding="async" onLoad={warmTheRest} />
            <figcaption>{s.caption}</figcaption>
          </figure>
        ))}
      </div>
      <div className="lp-mobile-points">
        {POINTS.map((p) => (
          <div key={p.title} className="lp-sec-card">
            <div className="landing-codeindex-capability-icon">{p.icon}</div>
            <h4>{p.title}</h4>
            <p>{p.desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
