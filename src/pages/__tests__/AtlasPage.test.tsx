/**
 * Atlas: its page, its place on top of the platform scene, and the
 * course of the made-up company both of them draw. Atlas is not out yet, so
 * every place that presents it must say so.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { AtlasPage } from '../AtlasPage'
import { Story } from '../site/Story'
import { ATLAS_STATUS } from '../site/siteData'
import { EVENTS, HOURS, LINKS, ORDER, STARTS, STORY, STORY_LINKS, happened, told } from '../site/atlasRun'

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('the Atlas page', () => {
  test('opens with the promise, and says at once that it is coming soon', () => {
    renderWithProviders(<AtlasPage />, { route: '/atlas' })
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Your whole company, AI-native.')
    expect(document.querySelector('.landing-hero')).toHaveTextContent(ATLAS_STATUS)
    expect(document.title).toMatch(/Atlas/)
  })

  test('every scene of the drawing is labelled as an illustration of something still coming', () => {
    renderWithProviders(<AtlasPage />, { route: '/atlas' })
    const stage = document.querySelector<HTMLElement>('#how')!
    expect(stage.querySelectorAll('.ms-step')).toHaveLength(5)
    for (let i = 0; i < 5; i++) {
      expect(stage.querySelector('.ps-note')).toHaveTextContent('Illustration. Atlas is coming soon.')
      fireEvent.click(within(stage).getByRole('button', { name: 'Next screen' }))
    }
  })

  test('parts what runs today from what does not, and links to what does', () => {
    renderWithProviders(<AtlasPage />, { route: '/atlas' })
    const status = document.querySelector<HTMLElement>('#status')!
    expect(within(status).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['Ready today', 'Coming with Atlas'])
    const base = Array.from(document.querySelectorAll('#foundation h4 a')).map((a) => a.getAttribute('href'))
    expect(base).toEqual(['/docchain', '/fleet'])
  })

  test('is on autopilot, with people as deep in the loop as the task needs', () => {
    renderWithProviders(<AtlasPage />, { route: '/atlas' })
    const part = document.querySelector<HTMLElement>('#autopilot')!
    expect(part).toHaveTextContent('As deeply as the task requires')
    expect(within(part).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['It just does it', 'It asks first', 'It works with you'])
    // Named like every other product: just its name.
    expect(document.querySelector('main')).not.toHaveTextContent('igni Atlas')
  })

  test('shows its film, which downloads nothing until it is played', () => {
    renderWithProviders(<AtlasPage />, { route: '/atlas' })
    const film = document.querySelector('#videos video')!
    expect(film).toHaveAttribute('src', '/videos/atlas-explainer.mp4')
    expect(film).toHaveAttribute('preload', 'none')
    expect(screen.getByRole('button', { name: 'Play Atlas, explained, 2:59' })).toBeInTheDocument()
  })

  test('makes no measured claim', () => {
    renderWithProviders(<AtlasPage />, { route: '/atlas' })
    expect(document.body.textContent).not.toMatch(/\d\s?%/)
  })
})

describe('the platform scene', () => {
  test('has Atlas above the modules, marked as coming soon', () => {
    renderWithProviders(<Story />)
    const tiles = Array.from(document.querySelectorAll('.ap-scene h4 a')).map((a) => a.getAttribute('href'))
    expect(tiles[0]).toBe('/atlas')
    expect(tiles).toContain('/fleet')
    expect(document.querySelector('.ap-tile--atlas')).toHaveTextContent(ATLAS_STATUS)
  })
})

describe('the tasks it draws', () => {
  test('everything on the map happens once, and only what starts a task comes from nothing', () => {
    expect([...ORDER].sort()).toEqual(EVENTS.map((e) => e.name).sort())
    const caused = new Set(LINKS.map(([, to]) => to))
    expect(ORDER.filter((name) => !caused.has(name))).toEqual(ORDER.slice(0, STARTS))
  })

  test('nothing happens before what led to it', () => {
    for (const [from, to] of LINKS) expect(ORDER.indexOf(from), `${from} before ${to}`).toBeLessThan(ORDER.indexOf(to))
    const names = STORY.map((e) => e.name)
    for (const [from, to] of STORY_LINKS) expect(names.indexOf(from), `${from} before ${to}`).toBeLessThan(names.indexOf(to))
  })

  test('nothing is drawn before it happens, and a decision waits until something follows from it', () => {
    expect(Object.values(happened(0)).every((s) => s === 'off')).toBe(true)
    const at = ORDER.indexOf('Anna decides') + 1
    expect(happened(at)['Anna decides']).toBe('wait')
    expect(happened(at).Signed).toBe('off')
    expect(happened(ORDER.length)['Anna decides']).toBe('done')
    expect(new Set(Object.values(happened(ORDER.length + 1)))).toEqual(new Set(['done']))
  })

  test('the map and the story tell the same day', () => {
    const onMap = (name: string) => HOURS.find((h) => h.x === EVENTS.find((e) => e.name === name)!.x)!.name
    const inStory = (name: string) => STORY.find((e) => e.name === name)!.note
    for (const [map, story] of [['Client email', 'Client email'], ['Contract draft', 'Draft 1'], ['Policy approved', 'New policy'], ['New terms', 'Draft 2'], ['Anna decides', 'One change'], ['Signed', 'Signed']])
      expect(inStory(story), story).toContain(onMap(map))
  })

  test('the way that was given up stays in the story', () => {
    expect(told(STORY.length)['Old terms']).toBe('dropped')
  })
})
