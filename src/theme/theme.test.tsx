/** The header's light and dark switch: it changes the page, and is remembered. */
import { afterEach, beforeEach, expect, test } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../test/render'
import { ThemeSwitch } from '../pages/site/SiteChrome'
import { darkOnly } from './theme'

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-color-mode')
})

test('switches to dark and back, and keeps the choice', () => {
  renderWithProviders(<ThemeSwitch />)
  fireEvent.click(screen.getByRole('button', { name: 'Switch to the dark theme' }))
  expect(document.documentElement).toHaveAttribute('data-color-mode', 'dark')
  cleanup()
  renderWithProviders(<ThemeSwitch />)
  fireEvent.click(screen.getByRole('button', { name: 'Switch to the light theme' }))
  expect(document.documentElement).toHaveAttribute('data-color-mode', 'light')
})

test('a dark picture is only for the dark theme', () => {
  expect(darkOnly('light', '(max-width: 600px)')).toBe('not all')
  expect(darkOnly('dark', '(max-width: 600px)')).toBe('(max-width: 600px)')
})
