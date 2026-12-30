import { ChevronLeftIcon, ChevronRightIcon, PlayIcon } from '@primer/octicons-react'
import type { StageTime } from './stageTime'
import './StageControls.css'

/* The row under a stage: how long the scene stays, and one step back or on. */

/** Octicons has no pause. */
const PauseIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M4.5 3h2v10h-2zM9.5 3h2v10h-2z" />
  </svg>
)

export function StageControls({ scenes, scene, time, onStep }: {
  /** Each scene's name, and how many seconds it stays. */
  scenes: { name: string; stay: number }[]
  scene: number
  time: StageTime
  onStep: (by: 1 | -1) => void
}) {
  const { paused, setPaused, seen, begun } = time
  return (
    <div className="ms-controls">
      <button type="button" className="ms-arrow" aria-label="Previous screen" disabled={scene === 0} onClick={() => onStep(-1)}>
        <ChevronLeftIcon size={20} />
      </button>
      {/* One piece for each screen. The one shown fills as its time runs, and
          the next comes when it is full; after the last, the first. */}
      <div className="ms-steps" role="img" aria-label={`Screen ${scene + 1} of ${scenes.length}: ${scenes[scene].name}`} data-paused={paused || !seen}>
        {scenes.map((s, n) => (
          <span key={s.name} className="ms-step" data-on={n === scene || undefined}>
            {n === scene && <i data-begun={begun || undefined} style={{ animationDuration: `${s.stay}s` }} onAnimationEnd={() => onStep(1)} />}
          </span>
        ))}
      </div>
      <button type="button" className="ms-arrow ms-pause" aria-label={paused ? 'Play the screens' : 'Pause the screens'} onClick={() => setPaused(!paused)}>
        {paused ? <PlayIcon size={16} /> : <PauseIcon size={16} />}
      </button>
      <button type="button" className="ms-arrow" aria-label="Next screen" onClick={() => onStep(1)}>
        <ChevronRightIcon size={20} />
      </button>
    </div>
  )
}
