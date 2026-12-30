/**
 * Light or dark: the system's, until the visitor chooses in the header; then
 * theirs, on every page and the next time.
 *
 * `data-color-mode` on <html> says which, and all CSS reads it there. A script
 * in index.html sets it before the first paint; this keeps it true after.
 */
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** index.html reads the same key. */
const KEY = 'igni-theme'

function chosen(): Theme | null {
  try {
    const kept = window.localStorage.getItem(KEY)
    return kept === 'light' || kept === 'dark' ? kept : null
  } catch {
    return null
  }
}

const system = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null)

const now = (): Theme => chosen() ?? (system()?.matches ? 'dark' : 'light')

const listeners = new Set<() => void>()

function apply() {
  document.documentElement.dataset.colorMode = now()
  listeners.forEach((f) => f())
}

export function setTheme(theme: Theme) {
  try {
    window.localStorage.setItem(KEY, theme)
  } catch {
    // Not kept: without storage the choice cannot be read back either.
  }
  apply()
}

function subscribe(f: () => void) {
  if (listeners.size === 0) {
    system()?.addEventListener?.('change', apply)
    window.addEventListener('storage', apply)
  }
  listeners.add(f)
  return () => {
    listeners.delete(f)
    if (listeners.size > 0) return
    system()?.removeEventListener?.('change', apply)
    window.removeEventListener('storage', apply)
  }
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, now)

/** For a `<source>` with the dark picture; `also` is a condition of its own. */
export const darkOnly = (theme: Theme, also = 'all') => (theme === 'dark' ? also : 'not all')
