/**
 * The header's cat sits left of the wordmark as decoration: the brand link
 * is still called "igni", and a page without WebGL renders without it.
 */

import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { catAt, earsTouch, jumped } from '../heroCat'
import { SiteNav } from '../../pages/site/SiteChrome'

describe('the header cat', () => {
  it('sits before the wordmark and leaves the link named igni', () => {
    render(
      <MemoryRouter>
        <SiteNav />
      </MemoryRouter>,
    )
    const brand = screen.getByRole('link', { name: 'igni' })
    const cat = brand.querySelector('.landing-nav-cat')
    expect(cat).not.toBeNull()
    expect(cat!.getAttribute('aria-label')).toBeNull()
    expect(brand.firstElementChild).toBe(cat)
    expect(brand.querySelector('h1')?.textContent).toBe('igni')
  })

  it('is a picture of itself where there is no GPU to paint its fur', () => {
    render(
      <MemoryRouter>
        <SiteNav />
      </MemoryRouter>,
    )
    const host = document.querySelector<HTMLElement>('.landing-nav-cat > span')
    expect(host?.style.background).toMatch(/cat\.webp/)
    expect(host?.childElementCount).toBe(0)
  })

  const rest = { x: 249, y: 480, size: 200 }
  const slot = { x: 144, y: 12, size: 30 }

  it('sits on its pillow, full size, and goes up only with the page', () => {
    expect(catAt(0, 0, rest, slot)).toEqual({ x: 105, y: 468, scale: 1 })
    expect(catAt(300, 0, rest, slot)).toEqual({ x: 105, y: 168, scale: 1 })
  })

  it('leaves when its ears touch the header, and lands in its place', () => {
    const y = earsTouch(rest, 52)
    expect(slot.y + catAt(y, 0, rest, slot).y + 200 * 0.09).toBeCloseTo(52)
    const end = catAt(y, 1, rest, slot)
    expect(end.x).toBeCloseTo(0)
    expect(end.y).toBeCloseTo(0)
    expect(end.scale).toBeCloseTo(30 / 200)
  })

  it('jumps at the speed of the scroll, and lands even when the scroll stops', () => {
    expect(jumped(14, 16)).toBeCloseTo(2 * jumped(7, 16))
    expect(jumped(-10, 16)).toBe(jumped(10, 16))
    expect(jumped(0, 16)).toBeGreaterThan(0)
    expect(jumped(3000, 16)).toBeLessThanOrEqual(0.1)
  })
})
