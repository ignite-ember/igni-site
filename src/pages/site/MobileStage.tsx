import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { DeviceStage, DUO, POINTS, type Device, type Layout } from './deviceStage'
import appChat from '../../assets/mobile/app-chat.webp'
import appChats from '../../assets/mobile/app-chats.webp'
import appAsk from '../../assets/mobile/app-ask.webp'
import appFoldFile from '../../assets/mobile/app-fold-file.webp'
import appFilesRoot from '../../assets/mobile/app-files-root.webp'
import appFilesDocs from '../../assets/mobile/app-files-docs.webp'
import appFilesMd from '../../assets/mobile/app-files-md.webp'
import statusDuo from '../../assets/mobile/status-duo.webp'
import duoModel from '../../assets/mobile/duo.glb?url'
import appFoldTerminal from '../../assets/mobile/app-fold-terminal.webp'
import statusPhone from '../../assets/mobile/status-phone.webp'
import duoLock from '../../assets/mobile/duo-lock.webp'
import lockAsk from '../../assets/mobile/lock-ask.webp'
import { useTerminalRun } from './terminalRun'
import { useFilesWalk, type FilesMoment } from './filesWalk'
import type { Duo } from './duo3d'
import { StageControls } from './StageControls'
import { reducedMotion, useStageTime } from './stageTime'
import './MobileStage.css'

/* ── The phone stage ──────────────────────────────────────────────
 *
 * igni mobile, moving as it moves (deviceStage.ts), on a phone that does
 * not hide what slides past its edge. One conversation runs through all of
 * it: the chat, what it asks, the terminal it runs in and the project's
 * files, on a phone and a foldable. The pages are the app's own screens with
 * sample data; the devices' frames are drawn, so they can change shape.
 */

type Note = { title: string; text: string; x: number; y: number; w: number }

/** How long a screen stays, in seconds. */
const STAY = 10

const SCENES: { id: string; tab: string; title: string; alt: string; notes: Note[]; stay?: number }[] = [
  {
    id: 'chats', tab: 'Chats', title: 'Every chat, a swipe away.',
    alt: 'igni on an iPhone: a chat swiped to the right, past the phone’s edge, with the list of chats beneath it.',
    notes: [{ title: 'Swipe right', text: 'Your chats are right underneath.', x: 40, y: 250, w: 240 }],
  },
  {
    id: 'approve', tab: 'Approve', title: 'It asks. You answer.',
    alt: 'An iPhone with an ask over the chat, “Allow Run command?”, to deploy a fix to staging, with Allow once and Reject. Beside it a folded iPhone Duo, locked, with the same ask on its Lock Screen.',
    notes: [
      { title: 'It asks first', text: 'The run waits until you answer.', x: 40, y: 250, w: 220 },
      { title: 'On your Lock Screen too', text: 'Answer without opening the app.', x: 652, y: 82, w: 320 },
    ],
  },
  {
    id: 'terminal', tab: 'Terminal', title: 'Unfold it, and watch it run.', notes: [],
    // Until it has deployed.
    stay: 12,
    alt: 'igni on an open iPhone Duo: the chat on the left, and on the right a terminal that installs the project’s libraries, runs its tests and deploys to staging.',
  },
  {
    id: 'files', tab: 'Files', title: 'Your project, in your hands.', notes: [],
    alt: 'The same open iPhone Duo: on the right someone taps Files, opens the docs folder, then webhooks.md, and reads it.',
  },
]

/** A device round a screen of `ratio` (height over width), with an even frame. */
const frame = (x: number, y: number, w: number, bezel: number, r: number, ratio: number): Device => ({ x, y, w, bezel, r, h: (w - 2 * bezel) * ratio + 2 * bezel })
const PHONE = POINTS.h / POINTS.w
const FOLD = 626 / 890

const WIDE: Layout = {
  width: 1120,
  chats: frame(316, 8, 290, 9, 48, PHONE),
  ask: frame(296, 8, 290, 9, 48, PHONE),
  duo: frame(646, 176, 308, 9, 42, DUO.h / DUO.w),
  fold: frame(170, 44, 780, 11, 48, FOLD),
}
const NARROW: Layout = {
  width: 360,
  chats: frame(8, 6, 236, 8, 40, PHONE),
  ask: frame(2, 40, 198, 7, 34, PHONE),
  duo: frame(206, 230, 152, 5, 22, DUO.h / DUO.w),
  fold: frame(4, 120, 352, 7, 26, FOLD),
}
/** The same width at which MobileStage.css moves the notes under the stage. */
const NARROW_BELOW = 640

const Shot = ({ src }: { src: string }) => <img src={src} alt="" draggable={false} loading="lazy" decoding="async" />

/** A whole screen of the app, which can stand outside the phone. */
const Page = ({ name, src, z, children }: { name: string; src: string; z: number; children?: ReactNode }) => (
  <div className="ms-page" data-ms={name} style={{ zIndex: z }}>
    <Shot src={src} />
    {children}
  </div>
)

/** The open Duo's screen, with the terminal on its right half at work. */
const OpenTerminal = ({ run }: { run: ReturnType<typeof useTerminalRun> }) => (
  <>
    <Shot src={appFoldTerminal} />
    <div className="ms-terminal">
      {run.lines.map((l, n) => (
        <div key={n} className={`ms-line ms-line--${l.kind}`}>
          {l.text}
        </div>
      ))}
      {run.ended && <div className="ms-line ms-line--command" />}
    </div>
  </>
)

/** The same screen, with someone going through the files on its right half. */
const OpenFiles = ({ run, walk }: { run: ReturnType<typeof useTerminalRun>; walk: FilesMoment }) => {
  const at = ['terminal', 'root', 'docs', 'file'].indexOf(walk.view)
  const point = (v: number) => `calc(${v} * var(--ms-point, 0rem))`
  return (
    <>
      <OpenTerminal run={run} />
      <div className="ms-files" data-at={walk.view}>
        <Shot src={appFoldFile} />
        <div className="ms-files-pages">
          <div className="ms-files-page"><Shot src={appFilesRoot} /></div>
          <div className="ms-files-page" data-in={at > 1}><Shot src={appFilesDocs} /></div>
          <div className="ms-files-page ms-files-page--read" data-in={at > 2}>
            <div style={{ translate: `0 ${point(-walk.scroll)}` }}><Shot src={appFilesMd} /></div>
            <div className="ms-files-title"><Shot src={appFilesMd} /></div>
          </div>
        </div>
        <div className="ms-files-status"><Shot src={statusDuo} /></div>
      </div>
      <i className="ms-finger" data-touch={walk.touch} style={{ translate: `${point(walk.x)} ${point(walk.y)}` }} />
    </>
  )
}

/** The metal of one half of the Duo: its outline, repeated through its depth. */
const LAYERS = 14
const Metal = () => (
  <>
    {Array.from({ length: LAYERS }, (_, n) => (
      <i key={n} className="ms-metal" style={{ transform: `translateZ(calc(var(--ms-thick) * ${(n / (LAYERS - 1)).toFixed(3)}))` }} />
    ))}
  </>
)

export function MobileStage() {
  const stage = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const motion = useRef<DeviceStage | null>(null)
  const [scene, setScene] = useState(0)
  const time = useStageTime(stage)
  const run = useTerminalRun(SCENES[scene].id === 'terminal', reducedMotion)
  const walk = useFilesWalk(SCENES[scene].id === 'files', reducedMotion)
  const duo = useRef<Duo | null>(null)
  const duoCanvas = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    if (!stage.current || !root.current) return
    const m = new DeviceStage({
      stage: stage.current,
      root: root.current,
      layout: (width) => ((root.current?.clientWidth || width) < NARROW_BELOW ? NARROW : WIDE),
      reduced: reducedMotion,
      onScene: setScene,
      duo: () => duo.current,
    })
    motion.current = m
    return () => m.destroy()
  }, [])

  // The 3D Duo comes in when the stage is near. Without WebGL, or if it does
  // not load, the CSS one stays.
  useEffect(() => {
    const canvas = duoCanvas.current
    if (!canvas || !stage.current || reducedMotion() || typeof IntersectionObserver === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return
    let gone = false
    const drop = () => {
      duo.current = null
      canvas.style.visibility = 'hidden'
      motion.current?.refresh()
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        import('./duo3d')
          .then((m) => (gone ? null : m.createDuo(canvas, { model: duoModel, lock: duoLock, ask: lockAsk, open: appFoldTerminal })))
          .then((d) => {
            if (gone || !d) return d?.destroy()
            duo.current = d
            motion.current?.refresh()
          })
          .catch(() => {})
      },
      { rootMargin: '60% 0%' },
    )
    io.observe(stage.current)
    canvas.addEventListener('webglcontextlost', drop)
    return () => {
      gone = true
      io.disconnect()
      canvas.removeEventListener('webglcontextlost', drop)
      duo.current?.destroy()
      duo.current = null
    }
  }, [])

  // What the terminal says is on the 3D screen too, while it opens or shuts.
  useEffect(() => {
    duo.current?.lines(run.lines, run.ended)
  }, [run])

  return (
    <div className="ms" ref={root}>
      <div className="ms-frame" data-stage="">
        <div className="ms-stage" ref={stage} role="img" aria-label={SCENES[scene].alt}>
          <div className="ms-rig">
            <div className="ms-device" data-ms="device" />
            <canvas className="ms-duo" data-ms="duo" ref={duoCanvas} />
            <Page name="chats" src={appChats} z={1} />
            <Page name="chat" src={appChat} z={2}>
              <div className="ms-ask" data-ms="ask">
                <Shot src={appAsk} />
              </div>
            </Page>
            <div className="ms-page" data-ms="fold-terminal" style={{ zIndex: 1 }}>
              <OpenTerminal run={run} />
            </div>
            <div className="ms-page" data-ms="fold-files" style={{ zIndex: 2 }}>
              <OpenFiles run={run} walk={walk} />
            </div>
            <div className="ms-page ms-status" data-ms="status-phone">
              <Shot src={statusPhone} />
            </div>
            {/* The phone's edge, over every page that slides past it; what is
                beyond it is dimmed. */}
            <div className="ms-beyond">
              <div className="ms-rim" data-ms="rim" />
            </div>
            {/* The Duo until it is open, as a solid: a half that stays, a half
                that turns on it, and the spine between them. Outside is the
                Lock Screen, with the same ask. */}
            <div className="ms-book" data-ms="book">
              <div className="ms-body" data-ms="body">
                <div className="ms-slab ms-slab--base">
                  <Metal />
                  <div className="ms-leaf ms-leaf--right">
                    <div>
                      <div className="ms-both">
                        <OpenTerminal run={run} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="ms-spine" data-ms="spine">
                  <Metal />
                  <Metal />
                </div>
                <div className="ms-slab" data-ms="cover">
                  <Metal />
                  <div className="ms-leaf ms-leaf--front">
                    <div>
                      <Shot src={duoLock} />
                      <div className="ms-lock-ask" data-ms="lock-ask">
                        <Shot src={lockAsk} />
                      </div>
                    </div>
                  </div>
                  <div className="ms-leaf ms-leaf--left">
                    <div>
                      <div className="ms-both">
                        <Shot src={appFoldTerminal} />
                      </div>
                      <div className="ms-both ms-blurred">
                        <Shot src={appFoldTerminal} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="ms-notes">
          {SCENES.map((s, n) => (
            <ul key={s.id} data-words={n} aria-hidden={n !== scene}>
              {s.notes.map((d) => (
                <li
                  key={d.title}
                  style={{ left: `${(d.x / WIDE.width) * 100}%`, top: `calc(${(d.y / WIDE.width) * 100}cqw * var(--ms-size))`, width: `${(d.w / WIDE.width) * 100}%` }}
                >
                  <strong>{d.title}</strong> {d.text}
                </li>
              ))}
            </ul>
          ))}
        </div>
        <div className="ms-titles">
          {SCENES.map((s, n) => (
            <h4 key={s.id} data-words={n} aria-hidden={n !== scene}>
              {s.title}
            </h4>
          ))}
        </div>
      </div>
      <StageControls scenes={SCENES.map((s) => ({ name: s.tab, stay: s.stay ?? STAY }))} scene={scene} time={time} onStep={(by) => motion.current?.step(by)} />
    </div>
  )
}
