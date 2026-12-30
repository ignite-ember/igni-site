import { useState } from 'react'

/** The beat of a part that is shown for one scene only. Once the scene is over
 * the part keeps its last beat, so it fades out as it was, not from the start. */
export function useHeld(on: boolean, beat: number): number {
  const [held, setHeld] = useState(beat)
  if (on && held !== beat) setHeld(beat)
  return on ? beat : held
}
