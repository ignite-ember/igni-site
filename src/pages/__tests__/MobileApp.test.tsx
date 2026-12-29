/**
 * igni mobile on the landing page: the three shapes the app lays itself
 * out for, one tab each, and the four things a buyer asks about it.
 */
import { afterEach, describe, expect, test } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { MobileApp } from '../site/MobileApp'

afterEach(cleanup)

describe('igni mobile', () => {
  test('opens on the iPhone, five screens from locked to open: the Lock Screen, the widget, the ask, the chats and a chat', () => {
    renderWithProviders(<MobileApp />)
    expect(screen.getByRole('tab', { name: 'iPhone' })).toHaveAttribute('aria-selected', 'true')
    const alts = within(screen.getByRole('tabpanel')).getAllByRole('img').map((i) => i.getAttribute('alt') ?? '')
    expect(alts).toHaveLength(5)
    for (const [i, alt] of [/Lock Screen/, /Home Screen/, /Allow run_shell\?/, /chats list/, /answering/].entries()) {
      expect(alts[i]).toMatch(alt)
    }
    expect(screen.getByRole('img', { name: /answering “what happens when the receiver is down\?”/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /chats list on an iPhone/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Home Screen with a large igni widget/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Lock Screen with an igni Live Activity/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Allow run_shell\?/ })).toBeInTheDocument()
  })

  test('no two tabs show the same screen', () => {
    renderWithProviders(<MobileApp />)
    const seen: string[] = []
    for (const tab of ['iPhone', 'iPhone Duo', 'iPad']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }))
      for (const img of within(screen.getByRole('tabpanel')).getAllByRole('img')) seen.push(img.getAttribute('src')!)
    }
    expect(new Set(seen).size).toBe(seen.length)
  })

  test.each([
    ['iPhone Duo', /open iPhone Duo/, /closed iPhone Duo/],
    ['iPad', /iPad in landscape/, /iPad in portrait/],
  ])('the %s tab shows that device, open and closed or both ways round', (tab, first, second) => {
    renderWithProviders(<MobileApp />)
    fireEvent.click(screen.getByRole('tab', { name: tab }))
    expect(screen.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', screen.getByRole('tab', { name: tab }).id)
    expect(screen.getByRole('img', { name: first })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: second })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Allow run_shell\?/ })).toBeNull()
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
