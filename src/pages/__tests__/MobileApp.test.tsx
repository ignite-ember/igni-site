/**
 * igni mobile on the landing page: the stage, one device at a time with the
 * parts that matter around it, and the four things a buyer asks about it.
 */
import { afterEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { MobileApp } from '../site/MobileApp'
import { ARRIVE_FROM, scene } from '../site/deviceStage'

afterEach(cleanup)

const shown = () => document.querySelector('.ms-steps')?.getAttribute('aria-label')
/** Presses Next, and lets the movement end. */
const next = () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  fireEvent.click(screen.getByRole('button', { name: 'Next screen' }))
  act(() => void vi.advanceTimersByTime(3000))
  vi.useRealTimers()
}

describe('igni mobile', () => {
  test('opens on the chats, with the chat swiped aside', () => {
    renderWithProviders(<MobileApp />)
    expect(shown()).toBe('Screen 1 of 4: Chats')
    expect(screen.getByRole('img', { name: /swiped to the right/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Every chat, a swipe away.' })).toBeInTheDocument()
  })

  test('Next goes through the screens, one at a time, and from the last to the first', () => {
    renderWithProviders(<MobileApp />)
    for (const [screenOf, picture, title] of [
      ['Screen 2 of 4: Approve', /Allow Run command/, 'It asks. You answer.'],
      ['Screen 3 of 4: Terminal', /installs the project’s libraries/, 'Unfold it, and watch it run.'],
      ['Screen 4 of 4: Files', /webhooks\.md/, 'Your project, in your hands.'],
      ['Screen 1 of 4: Chats', /swiped to the right/, 'Every chat, a swipe away.'],
    ] as const) {
      next()
      expect(shown()).toBe(screenOf)
      expect(screen.getByRole('img', { name: picture })).toBeInTheDocument()
      expect(document.querySelector('.ms-titles [aria-hidden="false"]')?.textContent).toBe(title)
    }
  })

  test('a press while the screens move is not saved up', () => {
    vi.useFakeTimers()
    try {
      renderWithProviders(<MobileApp />)
      const press = () => fireEvent.click(screen.getByRole('button', { name: 'Next screen' }))
      press()
      press()
      press()
      act(() => void vi.advanceTimersByTime(3000))
      expect(shown()).toBe('Screen 2 of 4: Approve')
    } finally {
      vi.useRealTimers()
    }
  })

  test('there is nothing before the first screen', () => {
    renderWithProviders(<MobileApp />)
    expect(screen.getByRole('button', { name: 'Previous screen' })).toBeDisabled()
  })

  test('a screen whose time is up brings the next', () => {
    renderWithProviders(<MobileApp />)
    // jsdom has no AnimationEvent, so React listens for the prefixed name.
    const fill = document.querySelector('.ms-step i')!
    for (const name of ['animationend', 'webkitAnimationEnd']) fireEvent(fill, new Event(name, { bubbles: true }))
    expect(shown()).toBe('Screen 2 of 4: Approve')
  })

  test('the screens can be held', () => {
    renderWithProviders(<MobileApp />)
    fireEvent.click(screen.getByRole('button', { name: 'Pause the screens' }))
    expect(document.querySelector('.ms-steps')).toHaveAttribute('data-paused', 'true')
    expect(screen.getByRole('button', { name: 'Play the screens' })).toBeInTheDocument()
  })

  test('the pages stand where the app puts them', () => {
    // The chats: the chat three quarters of a screen aside.
    expect(scene(0).chat).toBe(0.75)
    // The ask: the chat is back before it rises.
    expect(scene(ARRIVE_FROM)).toMatchObject({ chat: 0, ask: 0, card: 0 })
    // It is in the app, and on the folded Duo's Lock Screen beside it.
    expect(scene(1)).toMatchObject({ chat: 0, ask: 1, duo: 1, card: 1 })
    // The phone has gone, and the Duo is open in the middle.
    expect(scene(2)).toMatchObject({ leave: 1, centre: 1, cover: 1 })
    // Files is the same phone.
    expect(scene(3)).toEqual(scene(2))
    // The Duo stays out of the chats, and out of how they are first seen.
    expect(scene(0)).toMatchObject({ duo: 0 })
    expect(scene(ARRIVE_FROM)).toMatchObject({ duo: 0 })
  })

  test('the terminal installs the libraries, tests and deploys, from the top each time', () => {
    vi.useFakeTimers()
    try {
      renderWithProviders(<MobileApp />)
      const text = () => document.querySelector('[data-ms="fold-terminal"] .ms-terminal')?.textContent ?? ''
      const wait = (ms: number) => act(() => { for (let t = 0; t < ms; t += 20) vi.advanceTimersByTime(20) })
      const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
      press('Next screen')
      wait(2000)
      press('Next screen')
      wait(500)
      expect(text()).toBe('')
      wait(20000)
      expect(text()).toMatch(/uv sync.*8\/8.*fastapi==.*4 passed.*make deploy ENV=staging.*Deployed to staging/)
      press('Next screen')
      wait(1500)
      expect(text()).toMatch(/Deployed to staging/)
      press('Previous screen')
      wait(100)
      expect(text()).toBe('')
    } finally {
      vi.useRealTimers()
    }
  })

  test('says what a buyer asks: the signed yes, notifications, the MDM and the shapes', () => {
    renderWithProviders(<MobileApp />)
    for (const title of ['Signed on the phone', 'Where you already look', 'Managed by your MDM', 'Phone, foldable and tablet']) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    }
    // Push goes through a relay the customer opts into; the page must not
    // imply it is on by default.
    expect(screen.getByText(/Push is off until your administrator turns it on/)).toBeInTheDocument()
  })
})
