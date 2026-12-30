import { BellIcon, DeviceMobileIcon, LockIcon, ShieldCheckIcon } from '@primer/octicons-react'
import { MobileStage } from './MobileStage'
import './media.css'

/* ── igni mobile ──────────────────────────────────────────────────
 *
 * The stage (one device, its parts, swipe for the next), then what a
 * buyer asks about it. The app is not in the stores yet, which the
 * section says.
 */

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
  return (
    <div className="lp-mobile">
      <MobileStage />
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
