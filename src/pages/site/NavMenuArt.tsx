import { AtlasLoop } from './AtlasMap'
import { MODULES } from './moduleTiles'

/** One product's drawing, the same one the home page shows. */
export default function NavMenuArt({ of }: { of: string }) {
  if (of === 'atlas') return <AtlasLoop />
  return <>{MODULES.find((m) => m.href === `/${of}`)?.drawing}</>
}
