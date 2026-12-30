import type { ReactNode } from 'react'

/** The note beside a drawing: what the agent, or the module, says in this scene. */
export function Card({ on, head, children }: { on: boolean; head: ReactNode; children: ReactNode }) {
  return (
    <div className={on ? 'ps-card is-on' : 'ps-card'}>
      <div className="ps-card-head">{head}</div>
      {children}
    </div>
  )
}

/** A line of a card, which comes when it is time. */
export function Row({ on, children }: { on: boolean; children: ReactNode }) {
  return <div className={on ? 'ps-row is-on' : 'ps-row'}>{children}</div>
}
