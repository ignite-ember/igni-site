/**
 * `node scripts/sync-docs.mjs <pkg> snapshot <version>` freezes a hand-written package's next release from its
 * newest version. It took the first folder the file system listed, so the 1.0.20 snapshot started as a copy of
 * 1.0.17's pages.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { snapshot, versionFolders } from '../../scripts/sync-docs.mjs'
import { PACKAGES } from '../docs/docsManifest'

let content: string | undefined

afterEach(() => {
  if (content) rmSync(content, { recursive: true, force: true })
  content = undefined
  vi.restoreAllMocks()
})

/** A content folder with one package whose versions are written in an order no listing sorts by version. */
function contentWith(versions: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'snapshot-'))
  for (const version of versions) {
    mkdirSync(join(dir, 'core', version), { recursive: true })
    writeFileSync(join(dir, 'core', version, 'changelog.md'), `# ${version}\n`)
  }
  return dir
}

describe('a snapshot', () => {
  it('copies the newest version, not the first folder listed', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    content = contentWith(['1.0.17', '1.0.5', '1.0.19', '1.0.7', '1.0.18'])
    expect(snapshot('core', '1.0.20', undefined, content)).toBe(0)
    expect(readFileSync(join(content, 'core', '1.0.20', 'changelog.md'), 'utf8')).toBe('# 1.0.19\n')
  })

  it('copies the version it is told to', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    content = contentWith(['1.0.18', '1.0.19'])
    expect(snapshot('core', '1.0.20', '1.0.18', content)).toBe(0)
    expect(readFileSync(join(content, 'core', '1.0.20', 'changelog.md'), 'utf8')).toBe('# 1.0.18\n')
  })

  it('never overwrites a version', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    content = contentWith(['1.0.18', '1.0.19'])
    expect(snapshot('core', '1.0.18', undefined, content)).toBe(1)
    expect(readFileSync(join(content, 'core', '1.0.18', 'changelog.md'), 'utf8')).toBe('# 1.0.18\n')
  })
})

describe("each hand-written package's newest folder", () => {
  it.each(['core', 'app'])('is the version %s lists first', (pkg) => {
    const listed = PACKAGES.find((p) => p.slug === pkg)?.versions[0]
    expect(versionFolders(pkg)[0]).toBe(listed)
  })
})
