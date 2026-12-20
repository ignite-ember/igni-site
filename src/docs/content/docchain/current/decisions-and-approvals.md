**Decisions** are approvals, rejections, comments and state transitions, kept in a hash-chained ledger. A document or a state transition can require approval before it takes effect.

## The decision ledger

Every document has a decision ledger recording:

- **Approvals:** who approved the head version, with reasons and basis.
- **Rejections:** a comment marked rejected, with the reason.
- **Transitions:** state changes, with who, when and why.

Each entry is hash-chained like versions, so an auditor can verify the whole record.

An entry carries:

- `kind`: `approval`, `rejection`, or `transition`.
- `who`: the person or app that made it.
- `when`: the timestamp.
- `reason`: why (optional for transitions, required for rejections).
- `basis`: what it was based on (see below).
- `hash`: SHA256, chained from the previous entry.

## Approval policies

A document or a state transition can require approval. The policy names who must approve and how many:

```python
from igni_artifacts_client.models import ApprovalPolicy, Approver, AtLeast

approval = ApprovalPolicy(
    approvers=[
        Approver(kind='person', id='alice@acme.test'),
        Approver(kind='person', id='bob@acme.test'),
        Approver(kind='group', id='legal'),
    ],
    rule='any',  # any one approver is enough
)
```

**`approvers`** names people, apps (`app:<id>`), apps' end users (`space:<app id>/<their id>`), or groups (`group:<id>`).

**`rule`** is one of:

- `'any'`: at least one approver must approve.
- `'all'`: all named approvers must approve.
- `AtLeast(at_least=2)`: at least 2 (or any number) must approve.

**`valid_for_days`** (optional): approval expires after this many days of inactivity. The approvers are recorded in the ledger with the groups they belonged to at the time, so group membership changes later do not undo a past approval.

## Approving a version

A version can be published only after approval:

```python
await dc.chain.approve(
    slug,
    Decide(
        approve=True,
        reason='Reviewed and correct',
        basis=Basis(
            looked_at=['d-567'],  # I read these documents
            talked_to=['charlie@acme.test'],  # I consulted these people
            checked='We tested it in staging',
        ),
    ),
)
```

**`basis`** records what the approver considered:

- `looked_at`: documents they read.
- `talked_to`: people they consulted.
- `checked`: what they verified (free text).

A rejection uses `approve=False` and a reason.

Approval is **idempotent**: approving twice from the same person is a no-op. Changing an approval requires a new decision (a rejection, then a new approval).

## State transitions with approval

A type can require approval before a state transition:

```python
{
    'name': 'draft',
    'transitions': [
        {'from': 'draft', 'to': 'reviewed', 'by': ['writers']},
        {'from': 'reviewed', 'to': 'approved', 'requires_approval': True},
    ],
}
```

The document must be approved (by its own approval policy) before the transition is allowed.

## "Stop on red"

A document can be **halted** to block state transitions and approvals:

```python
await dc.chain.halt(slug, 'Investigation in progress', 'investigation')
```

This records a reason and a tag. The document:

- cannot be transitioned to a different state;
- cannot receive new approvals;
- can still be read and commented on.

Clearing the halt:

```python
await dc.chain.release(slug)
```

Releases record who, when and why.

## In the graph

A document's approval state is a property:

- `approved`: boolean; true if the head version is approved.
- `halted`: boolean; true if the document is halted.
- `halted_reason`: text if halted.

The approval state is indexed, so "every contract awaiting approval" is a Cypher query:

```cypher
MATCH (d:Contract)
WHERE NOT d.approved
RETURN d.name, d.state
```

## In the ledger

The decision ledger is a list of entries:

```json
{
  "decisions": [
    {
      "id": "decision-1",
      "kind": "approval",
      "who": "alice@acme.test",
      "when": "2026-12-20T10:00:00Z",
      "reason": "Reviewed and correct",
      "basis": {
        "looked_at": ["d-567"],
        "talked_to": ["charlie@acme.test"],
        "checked": "We tested it in staging"
      },
      "hash": "abc123..."
    },
    {
      "id": "decision-2",
      "kind": "transition",
      "who": "alice@acme.test",
      "when": "2026-12-20T10:05:00Z",
      "from": "draft",
      "to": "published",
      "reason": "Release candidate approved",
      "hash": "def456..."
    }
  ]
}
```

Each entry includes the hash of the previous entry, forming a chain.

## Verifying the ledger

The service provides a verification method:

```python
verification = await dc.chain.verify(slug)
# Returns all decisions and their hashes, verifiable as a chain
```

An auditor can check that no entry was modified or removed.
