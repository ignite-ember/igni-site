import { useRef, useState } from 'react'
import './media.css'
import { VIDEO_BASE, VIDEOS, type Video } from './videoData'

/* The films' cards and shelves; what the films are is in videoData.ts. */

/** The poster's play button, with the film's running time. */
function PlayOverlay({ video, onPlay }: { video: Video; onPlay: () => void }) {
  return (
    <button type="button" className="lp-video-play" onClick={onPlay} aria-label={`Play ${video.title}, ${video.length}`}>
      <span className="lp-video-play-icon" aria-hidden="true">
        {/* A solid triangle, not Primer's ringed PlayIcon: a ring inside
            the disc left a band of white around a small mark. */}
        <svg viewBox="0 0 24 24" fill="currentColor" focusable="false">
          <path d="M7 4.6v14.8a1.1 1.1 0 0 0 1.68.94l11.6-7.4a1.1 1.1 0 0 0 0-1.88L8.68 3.66A1.1 1.1 0 0 0 7 4.6z" />
        </svg>
      </span>
      <span className="lp-video-length">{video.length}</span>
    </button>
  )
}

// Two films talking at once help nobody: starting one pauses the rest.
function pauseOthers(self: HTMLVideoElement | null) {
  document.querySelectorAll<HTMLVideoElement>('.lp-video video').forEach((v) => {
    if (v !== self) v.pause()
  })
}

/** One film: its poster with a play button until it starts, then the player. */
export function VideoCard({ video }: { video: Video }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)

  const play = () => {
    setStarted(true)
    void ref.current?.play()
  }

  return (
    <figure className="lp-video">
      <div className="lp-video-frame">
        <video
          ref={ref}
          src={`${VIDEO_BASE}/${video.slug}.mp4`}
          poster={video.poster}
          preload="none"
          playsInline
          controls={started}
          onPlay={() => pauseOthers(ref.current)}
          aria-label={`${video.title}, ${video.length}`}
        />
        {!started && <PlayOverlay video={video} onPlay={play} />}
      </div>
      <figcaption>
        <strong>{video.title}</strong>
        <p>{video.desc}</p>
      </figcaption>
    </figure>
  )
}

/**
 * Scrolls `el` into view when it is not, its top below the sticky header
 * (its CSS scroll-margin-top). Block `start`: a smooth scroll to `nearest`
 * lands under the header, ignoring the margin.
 */
function bringIntoView(el: HTMLElement | null) {
  if (!el) return
  const box = el.getBoundingClientRect()
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  if (box.top >= margin && box.bottom <= window.innerHeight) return
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' })
}

/* The shelf's list, by who each film is for: the overview first, since
 * the others assume it. */
const SHELF_GROUPS = [
  { kind: 'overview', title: 'Start here', line: 'The whole of igni, for anyone new to it' },
  { kind: 'explainer', title: 'Explained', line: 'For leaders, compliance people and engineers' },
  { kind: 'developers', title: 'For developers', line: 'One real app, built part by part' },
] as const

/**
 * The landing page's films: one player, with every film listed beside it
 * (under it on a phone), grouped by who it is for. It opens on the
 * overview. Picking a film puts it in the player at its poster, with the
 * play button, and stops the one before; it plays when the visitor
 * presses play, so nothing downloads before they ask for a film.
 */
export function VideoShelf() {
  const ref = useRef<HTMLVideoElement>(null)
  const player = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<Video>(VIDEOS[0])
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)

  const play = () => {
    setStarted(true)
    // A film swapped out before it starts rejects its play(): nothing to report.
    ref.current?.play()?.catch(() => undefined)
  }

  const pick = (video: Video) => {
    if (video.slug !== current.slug) {
      // The new source stops the old film; the player shows the new one's
      // poster and play button until it is pressed.
      setCurrent(video)
      setStarted(false)
      setPlaying(false)
    }
    // On a phone the player is above the list: bring it back into view.
    bringIntoView(player.current)
  }

  return (
    <div className="lp-playlist">
      <figure ref={player} className="lp-video lp-playlist-player">
        <div className="lp-video-frame">
          <video
            ref={ref}
            src={`${VIDEO_BASE}/${current.slug}.mp4`}
            poster={current.poster}
            preload="none"
            playsInline
            controls={started}
            onPlay={() => {
              setPlaying(true)
              pauseOthers(ref.current)
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            aria-label={`${current.title}, ${current.length}`}
          />
          {!started && <PlayOverlay video={current} onPlay={play} />}
        </div>
      </figure>
      <div className="lp-playlist-list">
        {SHELF_GROUPS.map((g) => (
          <div key={g.kind} className="lp-playlist-group">
            <h4 className="lp-playlist-head">
              {g.title}
              <span>{g.line}</span>
            </h4>
            <ul>
              {VIDEOS.filter((v) => v.kind === g.kind && !v.soon).map((v) => {
                const here = v.slug === current.slug
                return (
                  <li key={v.slug}>
                    <button
                      type="button"
                      className="lp-playlist-item"
                      aria-current={here ? 'true' : undefined}
                      aria-label={`${v.title}, ${v.length}`}
                      aria-describedby={`lp-film-${v.slug}`}
                      onClick={() => pick(v)}
                    >
                      <img src={v.poster} alt="" loading="lazy" decoding="async" />
                      <span className="lp-playlist-text">
                        <span className="lp-playlist-title">
                          <strong>{v.title}</strong>
                          <span className="lp-playlist-meta">
                            {here && playing ? 'Playing · ' : ''}
                            {v.length}
                          </span>
                        </span>
                        <span className="lp-playlist-desc" id={`lp-film-${v.slug}`}>
                          {v.desc}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

/** A product page's films, explainer first; nothing for a product without any. */
export function ProductVideos({ product, title = 'In under four minutes.' }: { product: string; title?: string }) {
  const videos = VIDEOS.filter((v) => v.product === product)
  if (videos.length === 0) return null
  return (
    <section className="landing-section lp-center" id="videos">
      <span className="landing-section-label">Watch</span>
      <h3 className="lp-h3-tight">{title}</h3>
      <div className={`lp-videos-row lp-videos-row--product${videos.length === 1 ? ' lp-videos-row--one' : ''}`}>
        {videos.map((v) => (
          <VideoCard key={v.slug} video={v} />
        ))}
      </div>
    </section>
  )
}
