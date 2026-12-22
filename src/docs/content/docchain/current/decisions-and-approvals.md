A document can embody a decision: a budget, a pricing change, a regulated sign-off. DocChain records who decided that a version holds, on exactly that version, in a ledger nobody can quietly rewrite. A document can require others to be approved before it is ready, and when a decision is withdrawn, agents working on what was built on it stop.

```mermaid
flowchart LR
  B[budget 2027<br/>approved by CFO] -->|requires| H[hiring plan<br/>pending: CEO]
  R[region choice<br/>approved by app: compliance-bot] -->|requires| H
  H -->|requires| L[launch plan<br/>blocked: hiring plan]
```

## Which documents need approval

Approval belongs to the document. Whoever creates it says how it must be approved: in the igni app ("It needs approval") or in code. Its writers can change that later. Most documents never need one: a document with no policy is `not required`, and counts as approved wherever something requires it.

```python
from doc_chain.models import ApprovalPolicyInput, Approver, ApproverKind, AtLeast

await doc_chain.chain.set_approval_policy(slug, ApprovalPolicyInput(
    approvers=[
        Approver(kind=ApproverKind.PERSON, id=cfo_user_id),
        Approver(kind=ApproverKind.APP, id='compliance-bot'),
        Approver(kind=ApproverKind.GROUP, id=board),
    ],
    rule=AtLeast(at_least=2),          # or 'any' (the default), or 'all'
    valid_for_days=365,
))
```

```typescript
import { ApproverKind } from "@ignite-ember/doc-chain";

await docChain.chain.setApprovalPolicy(slug, {
  approvers: [
    { kind: ApproverKind.PERSON, id: cfoUserId },
    { kind: ApproverKind.APP, id: "compliance-bot" },
    { kind: ApproverKind.GROUP, id: board },
  ],
  rule: { at_least: 2 },          // or "any" (the default), or "all"
  valid_for_days: 365,
});
```

| | |
|---|---|
| `approvers` | People (by user id), apps (by app id), an app's end users (`<app id>/<their id>`) and project groups |
| `rule` | `any`, `all`, or `AtLeast(at_least=n)`. The same rule governs approving a version and withdrawing that approval |
| `reasons` | For approving, rejecting and withdrawing: `optional` or `required`. By default only a rejection and a withdrawal need one |
| `valid_for_days` | An approval under this policy expires after that many days |

- **The writer never approves their own version.** A person cannot approve a version they wrote, and an app cannot approve one written under its own identity. Nor can anybody who edited the draft it was published from, even when another person published it: a draft keeps everyone who edited it, and the version keeps that list. There is no setting for this.
- **Absence is not consent.** A listed approver who never decides counts for nothing.
- **A policy change is a decision too,** kept in the ledger with who made it. Adding a policy makes the head `pending`; removing one makes the document `not required`. `doc_chain.chain.clear_approval_policy(slug)` removes it.

### Stages in order

An approval can go through stages: a review, then a sign-off. Each stage has its own approvers and rule; an approver of a later stage decides only once every stage before it is met, and is told which comes first otherwise.

```python
from doc_chain.models import (
    ApprovalPolicyInput, ApprovalStageInput, Approver, ApproverKind, AtLeast,
)

await doc_chain.chain.set_approval_policy(slug, ApprovalPolicyInput(stages=[
    ApprovalStageInput(name='Review', approvers=[Approver(kind=ApproverKind.GROUP, id=risk_committee)], rule=AtLeast(at_least=2)),
    ApprovalStageInput(name='Sign-off', approvers=[Approver(kind=ApproverKind.PERSON, id=ciso)]),
]))
```

```typescript
import { ApproverKind } from "@ignite-ember/doc-chain";

await docChain.chain.setApprovalPolicy(slug, {
  stages: [
    { name: "Review", approvers: [{ kind: ApproverKind.GROUP, id: riskCommittee }], rule: { at_least: 2 } },
    { name: "Sign-off", approvers: [{ kind: ApproverKind.PERSON, id: ciso }] },
  ],
});
```

- **Approved when every stage is.** A decision counts for every stage its approver, or one of their groups, is in.
- **A withdrawal** by enough of any stage's approvers to have given it takes the approval back.
- **A rejection is final,** at any stage, as before.
- The policy's `approvers` list every stage's, so whatever lists a document's approvers shows them all.

### An approver may read

Whoever a document's policy names to decide on its newest version, a person, an app or a group's members, may read the document while the policy names them, so nobody has to share it with them separately. They read it only: being an approver never lets anyone write it. Taken out of the policy, they lose it at once.

## Deciding

```python
from doc_chain.models import DecisionReason

await doc_chain.chain.approve(slug, n, DecisionReason(reason='Numbers checked against the ledger'))
await doc_chain.chain.reject(slug, n, DecisionReason(reason='Q3 is missing'))
await doc_chain.chain.withdraw(slug, n, DecisionReason(reason='The vendor changed terms'))
```

```typescript
await docChain.chain.approve(slug, n, { reason: "Numbers checked against the ledger" });
await docChain.chain.reject(slug, n, { reason: "Q3 is missing" });
await docChain.chain.withdraw(slug, n, { reason: "The vendor changed terms" });
```

A version's state follows from its decisions:

```mermaid
stateDiagram-v2
  [*] --> pending: version written, policy applies
  [*] --> not_required: no policy
  pending --> approved: approvals meet the rule
  pending --> rejected: any approver rejects
  approved --> withdrawn: withdrawals meet the rule
  approved --> expired: valid_until passes
  withdrawn --> approved: approvals meet the rule again
  expired --> approved: approvals meet the rule again
  rejected --> [*]: final for this version
```

- **A veto.** Before a version is approved, one rejection by any listed approver rejects it, whatever the rule. A rejection is final for that version; the way forward is a new version.
- **Changing a decision follows the same rule.** Under `all` with two approvers, both must withdraw; under `any`, one is enough. One approver changing their mind does not undo what the rule decided.
- **A new version starts again.** It is `pending` and needs its own approvals; the old version's approval stays on record and does not carry over.
- **Expiry** blocks like `pending` but stops nobody, because nobody rejected anything. Approving the same version again renews it.

## The ledger

Each decision is an entry in the document's own decision ledger, a second hash chain beside its versions. An entry records its kind (`policy`, `approve`, `reject`, `withdraw`), the exact version and its chain hash, who decided, the reason, and its **basis**: the documents it rested on (every `requires` target and declared source), each with its version, chain hash and state as the decider saw them. So "what did the CFO see when approving" is a read, not a reconstruction.

- **Tamper-evident.** Deleting, altering or moving a decision breaks verification; `doc_chain.chain.verify` checks the ledger with the versions.
- **Never rewritten.** A withdrawal is a new entry; the approval it withdraws stays. The database refuses updates and deletes to the ledger.
- **A decision is not in the version's hash.** The version was fixed before anyone decided on it.

```python
history = await doc_chain.chain.decisions(slug)     # the policy, each version's state, and every entry with its basis
```

```typescript
const history = await docChain.chain.decisions(slug);   // the policy, each version's state, and every entry with its basis
```

## Requires: a gate

`requires` is a built-in relation type, declared like any [relation](/docs/docchain/relations) and pinned to a version. A document's **readiness** follows from it:

| Readiness | When | Agents may write |
|---|---|---|
| `ready` | Its head is approved or not required, and everything it requires is ready, at the pinned versions | Yes |
| `pending` | Its own decision is outstanding | Yes |
| `blocked` | Something it requires is pending, expired or blocked, however far up | Yes |
| `stale` | An input it pins has a newer version | Yes |
| `halted` | A version it pins, anywhere upstream, is rejected or withdrawn | **No** |
| `rejected` | Its head was rejected | **No**, except a new version written by a person |

Only a confirmed `requires` gates; one proposed by a model waits as a candidate. A `requires` that would close a loop is refused.

## Stop on red

When a version is rejected or its approval withdrawn, everything built on it is `halted`, and agents working on that branch stop at their next write: the service refuses an agent's new versions, drafts, repins and relations on a halted document, naming the red decision and the path to it. Nothing depends on an agent noticing. A person may still write a new version by hand, for example to rebase it on something else.

A halted document is released when the whole chain above it is fixed: each red version it pins has a newer, approved version, and nothing upstream is still rejected, withdrawn, pending or blocked. It is then `stale`, and a person brings it up to date as with any moved source.

## Following decisions

| Call | Answers |
|---|---|
| `doc_chain.chain.decisions(slug)` | The policy, each version's state, and the ledger |
| `doc_chain.chain.readiness(slug)` | Its readiness, and for `blocked`, `halted` or `stale` the path to each cause |
| `doc_chain.chain.impact(slug)` | Everything, at any depth, that requires or was built on it, with each one's state and readiness |
| `doc_chain.chain.blocked_by(slug)` | Every pending, rejected, withdrawn or expired version upstream, with the path to it |
| `doc_chain.decisions_due(…)` | Across what the caller may open: approvals by when they expire, filtered by project or approver |

The `approver` filter of `decisions_due` finds what waits on a person whether a stage names them or a group they're in.

In the graph, each `:Version` carries its `decision_state`, and each ledger entry is a `(:Decision)-[:ON]->(:Version)`, filtered to what the reader may open like everything else.

DocChain sends no reminders of its own about decisions. A [watch](/docs/docchain/watches) on the documents you care about, or `decisions_due`, gives an app what it needs to remind people itself.
