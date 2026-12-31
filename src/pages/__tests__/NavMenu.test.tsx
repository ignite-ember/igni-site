import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteNav } from '../site/SiteChrome'
import { ATLAS_STATUS, PRODUCTS } from '../site/siteData'

const menu = () => document.querySelector<HTMLElement>('.lp-nav-menu')!

describe('the Products menu', () => {
  it('leads to every product once, Atlas first', () => {
    render(<SiteNav />)
    expect([...menu().querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(PRODUCTS.map((p) => `/${p.slug}`))
    expect(within(menu()).getByText(ATLAS_STATUS)).toBeTruthy()
  })

  it('fetches its drawings only when somebody reaches for it', async () => {
    render(<SiteNav />)
    expect(menu().querySelector('.am, .ml-fleet')).toBeNull()
    fireEvent.focus(screen.getByRole('button', { name: /Products/ }))
    await expect.poll(() => menu().querySelectorAll('.am, .ml-docs, .ml-fleet, .ml-code, .ml-factory').length).toBe(5)
  })
})
