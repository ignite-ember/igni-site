/**
 * The explainer and developer films: on the landing page's shelf and on
 * the DocChain and Fleet pages.
 *
 * What matters to a visitor: each film says what it is and how long it
 * runs before they press play, nothing downloads until they do, and two
 * films never talk at once.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { ProductVideos, VideoShelf } from '../site/Videos'
import { VIDEOS } from '../site/videoData'

let play: ReturnType<typeof vi.fn<() => Promise<void>>>
let pause: ReturnType<typeof vi.fn<() => void>>

beforeEach(() => {
  // jsdom has no media playback; record what the page asks for.
  play = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
  pause = vi.fn<() => void>()
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function films(container: HTMLElement): HTMLVideoElement[] {
  return [...container.querySelectorAll('video')]
}

describe('the landing page shelf', () => {
  test('shows both explainers, then both developer cuts', () => {
    renderWithProviders(<VideoShelf />)
    const explained = screen.getByRole('heading', { name: /^Explained/ }).parentElement!
    const developers = screen.getByRole('heading', { name: /^For developers/ }).parentElement!
    expect(within(explained).getByText('DocChain, explained')).toBeInTheDocument()
    expect(within(explained).getByText('igni Fleet, explained')).toBeInTheDocument()
    expect(within(developers).getByText('DocChain for developers')).toBeInTheDocument()
    expect(within(developers).getByText('igni Fleet for developers')).toBeInTheDocument()
  })

  test('each film says how long it runs before it plays', () => {
    renderWithProviders(<VideoShelf />)
    for (const v of VIDEOS) {
      expect(screen.getByRole('button', { name: `Play ${v.title}, ${v.length}` })).toBeInTheDocument()
    }
  })

  test('nothing downloads until a visitor presses play', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    const all = films(container)
    expect(all).toHaveLength(VIDEOS.length)
    for (const f of all) {
      expect(f.getAttribute('preload')).toBe('none')
      expect(f.getAttribute('poster')).toBeTruthy()
      expect(f.getAttribute('src')).toMatch(/^\/videos\/[a-z-]+\.mp4$/)
    }
  })

  test('pressing play starts that film and hands over its controls', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    fireEvent.click(screen.getByRole('button', { name: /^Play DocChain, explained/ }))
    expect(play).toHaveBeenCalledTimes(1)
    const docchain = films(container).find((f) => f.src.endsWith('/docchain-explainer.mp4'))!
    expect(docchain.controls).toBe(true)
    expect(screen.queryByRole('button', { name: /^Play DocChain, explained/ })).toBeNull()
  })

  test('starting one film pauses the others', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    const [first, second] = films(container)
    fireEvent.play(second)
    // Every film but the one that started is paused.
    expect(pause).toHaveBeenCalledTimes(VIDEOS.length - 1)
    expect(pause.mock.contexts).toContain(first)
    expect(pause.mock.contexts).not.toContain(second)
  })
})

describe('a module page', () => {
  test.each(['docchain', 'fleet'])('%s shows its explainer, then its developer cut', (product) => {
    const { container } = renderWithProviders(<ProductVideos product={product} />)
    expect(films(container).map((f) => f.getAttribute('src'))).toEqual([
      `/videos/${product}-explainer.mp4`,
      `/videos/${product}-developers.mp4`,
    ])
  })

  test('a module without films shows no empty section', () => {
    const { container } = renderWithProviders(<ProductVideos product="codeindex" />)
    expect(container.querySelector('section, video')).toBeNull()
  })
})
