import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { StageControls } from '../StageControls'
import { reducedMotion, useStageTime } from '../stageTime'
import './ProductStage.css'

/* ── A module at work, on black ───────────────────────────────────
 *
 * One drawing that lives through a few scenes, each with a headline and a
 * line. A drawing is a plain function of the scene and of how many beats
 * the scene has lasted; ProductStage.css moves things between two states.
 * With reduced motion every scene shows how it ends.
 */

/** Half a second. */
const BEAT = 500
/** A scene that is over: every step of it has happened. */
const OVER = 99

export type DrawingProps = { scene: number; beat: number }
export type StageScene = { name: string; title: string; line: ReactNode; stay: number; /** Said under the drawing, when it is more than an illustration. */ note?: string }

function useBeat(scene: number, running: boolean) {
  const [at, setAt] = useState({ scene, beat: 0 })
  const [still] = useState(() => reducedMotion() || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (!running || still) return
    const id = window.setInterval(() => setAt((a) => ({ scene, beat: a.scene === scene ? a.beat + 1 : 1 })), BEAT)
    return () => window.clearInterval(id)
  }, [scene, running, still])
  if (still) return OVER
  return at.scene === scene ? at.beat : 0
}

export function ProductStage({ label, scenes, Drawing }: { label: string; scenes: StageScene[]; Drawing: ComponentType<DrawingProps> }) {
  const stage = useRef<HTMLDivElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [scene, setScene] = useState(0)
  const time = useStageTime(stage)
  const beat = useBeat(scene, time.seen && !time.paused)
  const step = (by: 1 | -1) => setScene((s) => Math.max(0, s + by) % scenes.length)

  return (
    <div className="ap-band ap-band--dark">
      <section className="landing-section lp-center ps" id="how">
        <span className="landing-section-label">{label}</span>
        <div className="ps-words">
          {scenes.map((s, n) => (
            <div key={s.name} className="ps-word" data-on={n === scene || undefined} aria-hidden={n !== scene}>
              <h3>{s.title}</h3>
              <p>{s.line}</p>
            </div>
          ))}
        </div>
        <div
          ref={stage}
          className="ps-stage"
          data-stage=""
          aria-hidden="true"
          onTouchStart={(e) => {
            touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
          }}
          onTouchEnd={(e) => {
            if (!touch.current) return
            const dx = e.changedTouches[0].clientX - touch.current.x
            const dy = e.changedTouches[0].clientY - touch.current.y
            touch.current = null
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
          }}
        >
          <Drawing scene={scene} beat={beat} />
        </div>
        <StageControls scenes={scenes} scene={scene} time={time} onStep={step} />
        <p className="ps-note">{scenes[scene].note ?? 'Illustration'}</p>
      </section>
    </div>
  )
}
