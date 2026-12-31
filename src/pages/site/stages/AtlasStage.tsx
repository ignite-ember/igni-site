import { AlertIcon, CheckCircleFillIcon, GitBranchIcon, LawIcon, MailIcon, PersonIcon, SparkleFillIcon, SyncIcon } from '@primer/octicons-react'
import type { ReactNode } from 'react'
import { CompanyMap, StoryMap } from '../AtlasMap'
import { ORDER, PATTERN, STARTS, STORY, happened, told, type States } from '../atlasRun'
import type { DrawingProps } from './ProductStage'
import { useHeld } from './useHeld'

/* Atlas: something happens and becomes a task, the task grows and changes,
 * the work gets done, its whole story can be read, and Atlas learns from
 * it. Made-up people and work. */

type Says = [icon: ReactNode, words: string]
type Shot = { states: States; pan: number; says: Says }

/** What Atlas says at the thing that happened last. */
const NEWS: Record<string, Says> = {
  'Client email': [<MailIcon size={16} />, 'A client asks for a contract'],
  'New rule': [<LawIcon size={16} />, 'A new rule comes out'],
  'Late delivery': [<AlertIcon size={16} />, 'A delivery is late'],
  'Contract draft': [<SparkleFillIcon size={16} />, 'An agent drafts the contract'],
  'Policy approved': [<PersonIcon size={16} />, 'The policy changes, and Tom approves it'],
  'New terms': [<SyncIcon size={16} />, 'And the policy changes the contract'],
  'Supplier called': [<SparkleFillIcon size={16} />, 'An agent asks the supplier'],
  'Refund asked': [<GitBranchIcon size={16} />, 'One late delivery becomes two tasks'],
  'New date': [<SparkleFillIcon size={16} />, 'The supplier gives a new date'],
  'Anna decides': [<PersonIcon size={16} />, 'Anna decides on the new terms'],
  'Client told': [<SparkleFillIcon size={16} />, 'An agent tells the client the new date'],
  'Tom decides': [<PersonIcon size={16} />, 'Tom decides on the refund'],
  Signed: [<CheckCircleFillIcon size={16} />, 'The contract is signed'],
  'Refund paid': [<CheckCircleFillIcon size={16} />, 'The refund is paid'],
  'Plan changed': [<CheckCircleFillIcon size={16} />, 'And the plan is changed'],
}

/** The scenes go on in one time: each starts where the one before it ended. */
function shot(scene: number, beat: number): Shot {
  const until = (n: number, pan: number): Shot => ({ states: happened(n), pan, says: NEWS[ORDER[n - 1]] })
  if (scene === 0) return until(Math.min(STARTS, 1 + Math.floor(beat / 4)), 14)
  if (scene === 1) return until(Math.min(9, STARTS + 1 + Math.floor(beat / 3)), beat < 6 ? 14 : 3)
  if (scene === 2) return until(Math.min(ORDER.length, 10 + Math.floor(beat / 3)), beat < 9 ? 0 : -12)
  const done = happened(ORDER.length + 1)
  if (scene === 3) return { states: done, pan: 0, says: NEWS.Signed }
  const proposed = beat >= 4 && beat < 10
  return {
    states: proposed ? { ...done, ...Object.fromEntries(PATTERN.map((name) => [name, 'plan' as const])) } : done,
    pan: 0,
    says:
      beat < 4
        ? [<AlertIcon size={16} />, 'The ninth late delivery this year']
        : beat < 10
          ? [<SparkleFillIcon size={16} />, 'Atlas proposes a standard way']
          : [<CheckCircleFillIcon size={16} />, 'Tom approves it for next time'],
  }
}

/** What the story explains as it is told. */
function why(n: number): string {
  if (n < 3) return 'It started with an email'
  if (n < 6) return 'Why a second draft? The policy changed'
  if (n < 8) return 'Anna asked for one change'
  return 'Signed. And you can see why'
}

export function AtlasStage({ scene, beat }: DrawingProps) {
  const inside = scene === 3
  const held = useHeld(inside, beat)
  const n = Math.min(STORY.length, 1 + Math.floor(held / 2))
  const { states, pan, says } = shot(scene, beat)
  return (
    <>
      <CompanyMap states={states} pan={pan} on={!inside} />
      <StoryMap states={told(n)} pan={n < 5 ? 13 : n < 7 ? 0 : -13} on={inside} />
      <div className="ps-chips">
        <span className={inside ? 'ps-chip' : 'ps-chip is-on'}>
          {says[0]} {says[1]}
        </span>
        <span className={inside ? 'ps-chip is-on' : 'ps-chip'}>
          <GitBranchIcon size={16} /> {why(n)}
        </span>
      </div>
    </>
  )
}
