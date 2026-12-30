import { useEffect, useState } from 'react'

/* Someone goes through the project's files on the open Duo: they tap Files,
 * open the docs folder, open webhooks.md, and read on. The pages are the
 * app's own, and so is how they come in: a folder, and then a file, from the
 * right, over what was there. */

export type FilesView = 'terminal' | 'root' | 'docs' | 'file'

export type FilesMoment = {
  view: FilesView
  /** The finger, in points of the open screen, and whether it is on the glass. */
  x: number
  y: number
  touch: 'away' | 'near' | 'down'
  /** How far the file is scrolled, in points. */
  scroll: number
}

const FILES = { x: 520, y: 584 }
const DOCS = { x: 640, y: 230 }
const WEBHOOKS = { x: 640, y: 363 }
const READ = 190

const WALK: (FilesMoment & { after: number })[] = [
  { after: 0, view: 'terminal', x: 700, y: 470, touch: 'away', scroll: 0 },
  { after: 700, view: 'terminal', ...FILES, touch: 'near', scroll: 0 },
  { after: 620, view: 'terminal', ...FILES, touch: 'down', scroll: 0 },
  { after: 170, view: 'root', ...FILES, touch: 'near', scroll: 0 },
  { after: 650, view: 'root', ...DOCS, touch: 'near', scroll: 0 },
  { after: 620, view: 'root', ...DOCS, touch: 'down', scroll: 0 },
  { after: 170, view: 'docs', ...DOCS, touch: 'near', scroll: 0 },
  { after: 750, view: 'docs', ...WEBHOOKS, touch: 'near', scroll: 0 },
  { after: 560, view: 'docs', ...WEBHOOKS, touch: 'down', scroll: 0 },
  { after: 170, view: 'file', ...WEBHOOKS, touch: 'near', scroll: 0 },
  { after: 1100, view: 'file', x: 690, y: 480, touch: 'near', scroll: 0 },
  { after: 560, view: 'file', x: 690, y: 480, touch: 'down', scroll: 0 },
  { after: 160, view: 'file', x: 690, y: 480 - READ, touch: 'down', scroll: READ },
  { after: 1000, view: 'file', x: 690, y: 480 - READ, touch: 'away', scroll: READ },
]

/** Starts over each time `on` turns true, and stays at its end. */
export function useFilesWalk(on: boolean, still: () => boolean): FilesMoment {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!on) return
    let id = 0
    const show = (k: number) => {
      setN(k)
      if (k + 1 < WALK.length) id = window.setTimeout(() => show(k + 1), WALK[k + 1].after)
    }
    id = window.setTimeout(() => show(still() ? WALK.length - 1 : 0), 0)
    return () => window.clearTimeout(id)
  }, [on, still])
  return WALK[n]
}
