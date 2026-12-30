/**
 * The header's cat: the Open Bot Avatar (MIT, github.com/DominikScholz/
 * open-bot-avatar) that sits in the desktop app's sidebar, idle here.
 */

import { useEffect, useRef } from 'react'
import { useHeroCat } from './heroCat'
import type { AvatarDefinition } from 'open-bot-avatar'
import { mountAvatar, type MountedAvatar } from 'open-bot-avatar/dom'
import picture from '../assets/cat.webp'

/** The gallery's cat, as published in open-bot-avatar's `gallery/cat.json`. */
const CAT: AvatarDefinition = {
  version: 1,
  id: 'cat',
  name: 'Cat',
  body: {
    path: 'M50 23C68 23 82 30 82 45C82 58 68 65 50 65C32 65 18 58 18 45C18 30 32 23 50 23ZM24 42C21 32 20 22 22 15C23 11 26 10 29 12C34 16 39 21 44 28L36 42ZM64 42L56 28C61 21 66 16 71 12C74 10 77 11 78 15C80 22 79 32 76 42ZM38 56L62 56C70 56 74 66 74 76C74 83 70 86 63 86L37 86C30 86 26 83 26 76C26 66 30 56 38 56ZM70 72C77 74 81 70 80 64C79 60 81 57 84 58C87 59 88.5 63 88 68C87 77 80 83 70 81Z',
  },
  eyes: { x: 50, y: 43, spacing: 17, scale: 1.1 },
}

/** The cat's gallery colour, the same as in the app. */
const CAT_COLOR = '#f8a01c'

/**
 * The fur is WebGL2. On a software renderer (no GPU, a headless browser)
 * painting it once holds up the page for half a second, on every page, so
 * there the cat is a picture of itself.
 */
function hasHardwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !/swiftshader|llvmpipe|software/i.test(renderer)
  } catch {
    return false
  }
}

/** `fromHero`: it starts out big, on the hero, and scrolls into the header. */
export function HeaderCat({ size = 30, fromHero = false }: { size?: number; fromHero?: boolean }) {
  const slot = useRef<HTMLSpanElement>(null)
  const host = useRef<HTMLSpanElement>(null)
  useHeroCat(slot, host, fromHero)

  useEffect(() => {
    if (!host.current) return
    if (!hasHardwareWebGL()) {
      host.current.style.background = `center / contain no-repeat url("${picture}")`
      return
    }
    let avatar: MountedAvatar | null = null
    let calm: IntersectionObserver | null = null
    try {
      avatar = mountAvatar(host.current, {
        definition: CAT,
        color: CAT_COLOR,
        material: 'fluffy',
        state: 'idle',
        // Decorative: the link already says "igni".
        label: '',
        followPointer: true,
      })
      // From the hero it brings a canvas of that size, and its fur takes longer
      // to draw than the 3D phone. While the phone is on screen it sits still.
      const phone = document.querySelector('.ms-stage')
      if (phone && typeof IntersectionObserver !== 'undefined') {
        let still = false
        calm = new IntersectionObserver(([e]) => {
          if (e.isIntersecting === still) return
          still = e.isIntersecting
          avatar?.update(still ? { reducedMotion: true, followPointer: false } : { reducedMotion: 'system', followPointer: true })
        })
        calm.observe(phone)
      }
    } catch {
      // No canvas here (a test DOM): the header works without the cat.
    }
    return () => {
      calm?.disconnect()
      avatar?.destroy()
    }
  }, [])

  return (
    <span ref={slot} className="landing-nav-cat" aria-hidden="true" style={{ width: size, height: size }}>
      <span ref={host} />
    </span>
  )
}
