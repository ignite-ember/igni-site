import { useEffect, useState } from 'react'

/** What the terminal on the open Duo runs: a sample project, put on its feet. */
export type Line = { text: string; kind: 'command' | 'plain' | 'added' | 'good' }

const LINES: (Line & { after: number })[] = [
  { kind: 'command', text: 'uv sync', after: 400 },
  { kind: 'plain', text: 'Resolved 9 packages in 412ms', after: 450 },
  { kind: 'plain', text: 'Preparing packages', after: 250 },
  { kind: 'plain', text: 'Installed 8 packages in 31ms', after: 200 },
  { kind: 'added', text: 'anyio==4.9.0', after: 90 },
  { kind: 'added', text: 'fastapi==0.115.14', after: 90 },
  { kind: 'added', text: 'httpx==0.28.1', after: 90 },
  { kind: 'added', text: 'pydantic==2.11.7', after: 90 },
  { kind: 'added', text: 'pytest==8.4.1', after: 90 },
  { kind: 'added', text: 'redis==6.2.0', after: 90 },
  { kind: 'added', text: 'sqlalchemy==2.0.41', after: 90 },
  { kind: 'added', text: 'uvicorn==0.35.0', after: 90 },
  { kind: 'command', text: 'uv run pytest -q', after: 600 },
  { kind: 'good', text: '....                              [100%]', after: 900 },
  { kind: 'good', text: '4 passed in 0.84s', after: 200 },
  { kind: 'command', text: 'make deploy ENV=staging', after: 600 },
  { kind: 'plain', text: 'Building payments-service', after: 500 },
  { kind: 'plain', text: 'Pushing the image', after: 900 },
  { kind: 'good', text: 'Deployed to staging', after: 900 },
]
const PACKAGES = 8
const BAR = 20
const KEY_MS = 42
const PACKAGE_MS = 130
/** The Duo opens first. */
const OPENS_MS = 850

type Moment = { after: number; lines: Line[]; ended: boolean }

/** Every state of the terminal in turn, and how long after the last it comes. */
const MOMENTS: Moment[] = (() => {
  const all: Moment[] = [{ after: 0, lines: [], ended: true }]
  let done: Line[] = []
  for (const { after, ...line } of LINES) {
    if (line.kind === 'command') {
      for (let n = 1; n <= line.text.length; n++) {
        all.push({ after: n === 1 ? after : KEY_MS, lines: [...done, { ...line, text: line.text.slice(0, n) }], ended: false })
      }
    } else if (line.text === 'Preparing packages') {
      for (let n = 0; n <= PACKAGES; n++) {
        const full = Math.round((BAR * n) / PACKAGES)
        line.text = `Preparing ${'━'.repeat(full)}${'─'.repeat(BAR - full)} ${n}/${PACKAGES}`
        all.push({ after: n ? PACKAGE_MS : after, lines: [...done, { ...line }], ended: false })
      }
    } else {
      all.push({ after, lines: [...done, line], ended: false })
    }
    done = [...done, line]
  }
  all.push({ after: 300, lines: done, ended: true })
  return all
})()

/** Runs from the top each time `on` turns true, and stays at its end. */
export function useTerminalRun(on: boolean, still: () => boolean): Moment {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!on) return
    let id = 0
    const show = (k: number) => {
      setN(k)
      if (k + 1 < MOMENTS.length) id = window.setTimeout(() => show(k + 1), MOMENTS[k + 1].after + (k ? 0 : OPENS_MS))
    }
    id = window.setTimeout(() => show(still() ? MOMENTS.length - 1 : 0), 0)
    return () => window.clearTimeout(id)
  }, [on, still])
  return MOMENTS[n]
}
