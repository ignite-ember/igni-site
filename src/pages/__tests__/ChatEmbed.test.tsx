/**
 * igni in a host's own product: the embeddable chat, shown on the landing
 * page and the Fleet page.
 *
 * What it must say: that each of the host's users gets a whole app of
 * their own, isolated and encrypted, not a chatbot; and the example host
 * is the made-up ACME, never a real customer.
 */
import { afterEach, describe, expect, test } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/render'
import { ChatEmbed } from '../site/ChatEmbed'

afterEach(cleanup)

describe('igni in your product', () => {
  test('opens on the panel’s home page and switches to an ask and to files', () => {
    renderWithProviders(<ChatEmbed />)
    expect(screen.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('img', { name: /Ask ACME anything/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'An ask' }))
    expect(screen.getByRole('img', { name: /Allow Update document\?/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Files' }))
    expect(screen.getByRole('img', { name: /the agent’s files/ })).toBeInTheDocument()
  })

  test('says it is a whole app per user, isolated and encrypted, not a chatbot', () => {
    renderWithProviders(<ChatEmbed />)
    for (const title of ['A whole app, not a chatbot', 'Isolated, one per user', 'Encrypted with its own key']) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    }
  })

  test('names only the made-up ACME as the host', () => {
    const { container } = renderWithProviders(<ChatEmbed />)
    const everything = container.innerHTML
    expect(everything).not.toMatch(/isora/i)
    expect(everything).toContain('ACME')
  })
})
