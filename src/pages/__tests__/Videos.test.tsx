/**
 * The explainer and developer films: on the landing page's shelf and on
 * the DocChain, Fleet and Atlas pages.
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

/** What the shelf offers: everything that is out. */
const SHELF = VIDEOS.filter((v) => !v.soon)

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
  function list() {
    // The list's films, not the player's own Play button.
    return screen.getAllByRole('button', { name: /^(?!Play ).*, \d:\d\d$/ })
  }

  test('one player, opening on igni as a whole', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    expect(films(container).map((f) => f.getAttribute('src'))).toEqual(['/videos/igni-explainer.mp4'])
    expect(screen.getByRole('button', { name: 'Play igni, explained, 3:10' })).toBeInTheDocument()
  })

  test('lists every film beside it: the overview, both explainers, then both developer cuts', () => {
    renderWithProviders(<VideoShelf />)
    expect(list().map((b) => b.getAttribute('aria-label'))).toEqual(SHELF.map((v) => `${v.title}, ${v.length}`))
    const group = (name: RegExp) => screen.getByRole('heading', { name }).parentElement!
    expect(within(group(/^Start here/)).getByText('igni, explained')).toBeInTheDocument()
    expect(within(group(/^Explained/)).getByText('DocChain, explained')).toBeInTheDocument()
    expect(within(group(/^Explained/)).getByText('igni Fleet, explained')).toBeInTheDocument()
    expect(within(group(/^For developers/)).getByText('DocChain for developers')).toBeInTheDocument()
    expect(within(group(/^For developers/)).getByText('igni Fleet for developers')).toBeInTheDocument()
  })

  test('each film in the list says how long it runs and what it covers', () => {
    renderWithProviders(<VideoShelf />)
    for (const v of SHELF) {
      const item = screen.getByRole('button', { name: `${v.title}, ${v.length}` })
      expect(item).toHaveAccessibleDescription(v.desc)
    }
  })

  test('nothing downloads until a visitor presses play', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    const [player] = films(container)
    expect(player.getAttribute('preload')).toBe('none')
    expect(player.getAttribute('poster')).toBeTruthy()
    expect(play).not.toHaveBeenCalled()
  })

  test('pressing play starts the film and hands over its controls', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    fireEvent.click(screen.getByRole('button', { name: /^Play igni, explained/ }))
    expect(play).toHaveBeenCalledTimes(1)
    expect(films(container)[0].controls).toBe(true)
    expect(screen.queryByRole('button', { name: /^Play igni, explained/ })).toBeNull()
  })

  test('picking a film from the list puts it in the player, ready to play, and marks it', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    const first = screen.getByRole('button', { name: 'igni, explained, 3:10' })
    expect(first).toHaveAttribute('aria-current', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'DocChain for developers, 3:38' }))
    const [player] = films(container)
    expect(player.getAttribute('src')).toBe('/videos/docchain-developers.mp4')
    expect(player.getAttribute('aria-label')).toBe('DocChain for developers, 3:38')
    expect(screen.getByRole('button', { name: 'DocChain for developers, 3:38' })).toHaveAttribute('aria-current', 'true')
    expect(first).not.toHaveAttribute('aria-current')
    // It waits at its poster for play: no autoplay.
    expect(play).not.toHaveBeenCalled()
    expect(player.controls).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Play DocChain for developers, 3:38' }))
    expect(play).toHaveBeenCalledTimes(1)
  })

  test('picking another film while one plays stops it and waits at the new poster', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    fireEvent.click(screen.getByRole('button', { name: /^Play igni, explained/ }))
    const [player] = films(container)
    fireEvent.play(player)
    expect(player.controls).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'igni Fleet, explained, 3:34' }))
    expect(player.getAttribute('src')).toBe('/videos/fleet-explainer.mp4')
    expect(play).toHaveBeenCalledTimes(1)
    expect(player.controls).toBe(false)
    expect(screen.getByRole('button', { name: 'Play igni Fleet, explained, 3:34' })).toBeInTheDocument()
    expect(screen.queryByText(/Playing/)).toBeNull()
  })

  test('the list says which film is playing, and stops saying so on pause', () => {
    const { container } = renderWithProviders(<VideoShelf />)
    const item = screen.getByRole('button', { name: 'igni, explained, 3:10' })
    const [player] = films(container)
    fireEvent.play(player)
    expect(within(item).getByText(/Playing/)).toBeInTheDocument()
    fireEvent.pause(player)
    expect(within(item).queryByText(/Playing/)).toBeNull()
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

  test('Atlas has one film, which says it is coming soon and stays off the landing page', () => {
    const { container } = renderWithProviders(<ProductVideos product="atlas" title="In three minutes." />)
    expect(films(container).map((f) => f.getAttribute('src'))).toEqual(['/videos/atlas-explainer.mp4'])
    expect(container.querySelector('figcaption')).toHaveTextContent(/Coming soon/)
    expect(SHELF.map((v) => v.product)).not.toContain('atlas')
  })

  test('starting one film pauses the other', () => {
    const { container } = renderWithProviders(<ProductVideos product="fleet" />)
    const [first, second] = films(container)
    fireEvent.play(second)
    expect(pause).toHaveBeenCalledTimes(1)
    expect(pause.mock.contexts).toContain(first)
    expect(pause.mock.contexts).not.toContain(second)
  })

  test('a module without films shows no empty section', () => {
    const { container } = renderWithProviders(<ProductVideos product="codeindex" />)
    expect(container.querySelector('section, video')).toBeNull()
  })
})
