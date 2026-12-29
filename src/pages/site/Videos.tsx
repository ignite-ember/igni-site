import { useRef, useState } from 'react'
import './media.css'
import { VIDEO_BASE, VIDEOS, type Video } from './videoData'

/* The films' cards and shelves; what the films are is in videoData.ts. */

/** One film: its poster with a play button until it starts, then the player. */
export function VideoCard({ video }: { video: Video }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)

  const play = () => {
    setStarted(true)
    void ref.current?.play()
  }

  // Two films talking at once help nobody: starting one pauses the rest.
  const pauseOthers = () => {
    document.querySelectorAll<HTMLVideoElement>('.lp-video video').forEach((v) => {
      if (v !== ref.current) v.pause()
    })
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
          onPlay={pauseOthers}
          aria-label={`${video.title}, ${video.length}`}
        />
        {!started && (
          <button type="button" className="lp-video-play" onClick={play} aria-label={`Play ${video.title}, ${video.length}`}>
            <span className="lp-video-play-icon" aria-hidden="true">
              {/* A solid triangle, not Primer's ringed PlayIcon: a ring inside
                  the disc left a band of white around a small mark. */}
              <svg viewBox="0 0 24 24" fill="currentColor" focusable="false">
                <path d="M7 4.6v14.8a1.1 1.1 0 0 0 1.68.94l11.6-7.4a1.1 1.1 0 0 0 0-1.88L8.68 3.66A1.1 1.1 0 0 0 7 4.6z" />
              </svg>
            </span>
            <span className="lp-video-length">{video.length}</span>
          </button>
        )}
      </div>
      <figcaption>
        <strong>{video.title}</strong>
        <p>{video.desc}</p>
      </figcaption>
    </figure>
  )
}

/** The landing page's shelf: both explainers, then both developer cuts. */
export function VideoShelf() {
  const groups = [
    {
      title: 'Explained',
      line: 'For leaders, compliance people and engineers',
      videos: VIDEOS.filter((v) => v.kind === 'explainer'),
    },
    {
      title: 'For developers',
      line: 'One real app, built part by part',
      videos: VIDEOS.filter((v) => v.kind === 'developers'),
    },
  ]
  return (
    <div className="lp-videos">
      {groups.map((g) => (
        <div key={g.title} className="lp-videos-group">
          <h4 className="lp-videos-head">
            {g.title}
            <span>{g.line}</span>
          </h4>
          <div className="lp-videos-row">
            {g.videos.map((v) => (
              <VideoCard key={v.slug} video={v} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** A module page's two films, explainer first; nothing for a module without any. */
export function ProductVideos({ product }: { product: string }) {
  const videos = VIDEOS.filter((v) => v.product === product)
  if (videos.length === 0) return null
  return (
    <section className="landing-section lp-center" id="videos">
      <span className="landing-section-label">Watch</span>
      <h3 className="lp-h3-tight">In under four minutes</h3>
      <div className="lp-videos-row lp-videos-row--product">
        {videos.map((v) => (
          <VideoCard key={v.slug} video={v} />
        ))}
      </div>
    </section>
  )
}
