A **type** defines the shape of documents in a project: their fields, their states and the transitions between states. Every document belongs to exactly one type. Documents with no type are `note`s, with free-text details.

Types are defined as data, not code, and can be changed while the system runs. Each project defines its own types. An application — a risk register, a contract system, a hiring pipeline — is built *on* DocChain using types a customer defines, not *in* it.

## A type

A type is defined with:

```python
from igni_artifacts_client.models import TypeDefinitionInput, FieldDefinitionInput

type_def = TypeDefinitionInput(
    name='risk',
    label='Risk',
    fields=[
        FieldDefinitionInput(name='likelihood', type='number', required=True, filterable=True),
        FieldDefinitionInput(name='impact', type='number', required=True, filterable=True),
        FieldDefinitionInput(name='weight', type='number', default=1),
        FieldDefinitionInput(name='treatment', type='choice', choices=['accept', 'mitigate', 'transfer', 'avoid'], filterable=True),
        FieldDefinitionInput(name='owner', type='person', filterable=True),
        FieldDefinitionInput(name='ticket', type='reference', system='jira'),
    ],
    states=[
        {'name': 'draft', 'initial': True},
        {'name': 'assessed'},
        {'name': 'treated'},
        {'name': 'closed', 'final': True},
    ],
    transitions=[
        {'from': 'draft', 'to': 'assessed', 'by': ['role:risk_assessor']},
        {'from': 'assessed', 'to': 'treated', 'by': ['field:owner'], 'reason': 'required'},
        {'from': 'treated', 'to': 'closed', 'requires_approval': True},
    ],
)
```

- **Types belong to a project:** projects differ, and applying the same types to several projects is a few SDK calls.
- **Every type, field, state and transition has a permanent id**, made when it is defined. `name` and `label` can change; stored values and hashes use the id, so a rename never touches history.
- **A document has exactly one type**, chosen when it is created. A document of no type is a `note`, as today: free details, no states.

## Field types

Every field has `name`, `type`, `required`, `default`, `filterable`, and a `description`.

| Type | Holds | Graph property | In conditions |
|---|---|---|---|
| `text` | a string; `multiline` for long text | string; a text index when filterable | `eq`, `contains`, `is_null` |
| `number` | a decimal with `scale` (digits after the point), never a float | float for range queries; exact decimal as text | `eq`, `lt`, `lte`, `gt`, `gte`, `is_null` |
| `date` | a date, or `datetime` with a time | Neo4j date / datetime | `eq`, `lt`, `lte`, `gt`, `gte`, `is_null` |
| `boolean` | yes / no | boolean | `eq`, `is_null` |
| `choice` | one of the type's `choices`; `multiple` for several | string, or a list | `eq`, `in`, `is_null` |
| `person` | a person or an app of the organisation, by id | the id; `multiple` for several | `eq` (by id), `is_null` |
| `reference` | an outside record: `system` and its `id` (a ticket, an asset) | `"<system>:<id>"`, indexed | `eq`, `is_null` |
| `link` | a link to something kept elsewhere (a file, a page): `url`, optionally its `sha256` and `expires` | url, hash, expiry | `is_null` |
| `table` | rows, each with typed `columns` (any above but `table`) | a `:Row` node per row, typed properties | — (query row fields instead) |
| `list` | a list of text | list of strings | — (not in conditions) |

**Relations, not fields, link documents.** "This risk's control" is a typed relation, pinned to the control's version. `person` and `reference` are fields because what they point at is not a document.

**DocChain keeps no files:** a `link` points at where the file is — an S3 key, a URL, anything. When the link carries the file's `sha256`, that hash is in the version's hash, so the chain proves which file a decision rested on even though DocChain never held it. `expires` is a date like any other, for "what expires this month" queries; DocChain sends no reminders.

**Tables hold many small records in one document.** A survey response is one document of type `response` with a `table` field `answers`: one row per question, columns `question` (a pinned reference to the question document), `value`, `score`, `comment`. People fill it in a draft; publishing commits one version. In the graph each row is a `:Row` node, so "average score per question across responses" is one Cypher query.

## States and transitions

Each type defines its own states and the transitions between them. A document of that type is always in one state.

- **Who may move it:** `by` lists who may make each transition: `role:<name>`, `field:<person field>` (the person the document names, such as its owner), `group:<id>` (a member of one of the project's groups), `writers`, or anybody who may write it when left out.
- **Conditions:** `reason` (`optional` / `required`), and `requires_approval` (the head version must be `approved`, see [Decisions and approvals](/docs/docchain/decisions-and-approvals)).
- **Recorded in the ledger.** A transition is an entry in the document's decision ledger with `from`, `to`, who, why, hash-chained like approvals. A state change is not a new version: the content did not change.
- **In the graph:** the state is a property on the document (`state`), indexed, so "every assessment awaiting review" is a filter.

The service checks each transition against the type's definition at the moment it is made: an undefined transition is refused with the allowed ones listed.

## Computed values

Nothing is computed and stored. Weights, likelihoods and impacts are fields; a risk score or a weighted survey score is computed where it is read:

```cypher
MATCH (r:Risk)
RETURN r.title, r.likelihood * r.impact * coalesce(r.weight, 1) AS score
ORDER BY score DESC
```

So a change of formula is a change of query, never a migration, and the record never holds a number that disagrees with its inputs.

## Changing a type while it is in use

Definitions are versioned: every change is recorded with who and when, and each document version records the definition version it was checked against, so the past always reads as it was written.

| Change | What happens |
|---|---|
| Add a field, a choice, a state, a transition | Takes effect at once |
| Make a field required | Existing documents are flagged "missing: …" and need it on their next version |
| Remove a field | Gone from new versions; old versions keep their value, in their hash |
| Change a field's type | Refused when an existing value does not convert, naming the documents that block it |
| Remove a choice or a state in use | Refused while a document's head uses it, naming which; or allowed with a mapping to another |
| Rename | Free: values and hashes use the permanent id; the graph's property and label follow the new name, so Cypher written with the old name needs changing |

The graph follows: a new filterable field gets its index (`CREATE INDEX IF NOT EXISTS FOR (n:Risk) ON (n.f_impact)`), a removed one loses it, and a replica rebuilt from Postgres gets every index from the definitions. A new index fills in the background; queries work meanwhile, slower.

## Access rules on a type

A type can grant access to its documents through **access rules.** See [Access rules](/docs/docchain/access#access-rules) for the full details. Each rule grants read, write or create to a group, role or app's end users, optionally filtered by conditions on fields, state or reachability through relations.

```python
TypeDefinitionInput(
    name='contract',
    fields=[...],
    access=[
        {'who': 'group:<legal>', 'grants': 'write'},
        {'who': 'group:<finance>', 'grants': 'read', 'when': {'field': 'value', 'op': 'gte', 'value': 100000}},
        {'who': 'group:<auditors>', 'grants': 'read', 'when': {'state': ['signed', 'expired']}},
    ],
)
```

Approval and transition rules refer to approvers and transition givers by the same subject types: `group:<id>`, `role:<name>`, `field:<name>`, and also `person:<id>` and `app:<id>`.
