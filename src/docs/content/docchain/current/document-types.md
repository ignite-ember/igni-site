A **type** defines the shape of documents in a project: their fields, their states and the transitions between states. Every document belongs to exactly one type. Documents with no type are `note`s, with free-text details.

Types are defined as data, not code, and can be changed while the system runs. Each project defines its own types. An application — a risk register, a contract system, a hiring pipeline — is built *on* DocChain using types a customer defines, not *in* it.

## A type

A type is defined with:

```python
from uuid import uuid4

from doc_chain.models import (
    FieldDefinitionInput, FieldType, StateDefinition, TransitionDefinition, TypeDefinitionInput,
)

DRAFT, ASSESSED, TREATED, CLOSED = (uuid4().hex for _ in range(4))   # ids: 32 hex digits, permanent

type_def = TypeDefinitionInput(
    name='risk',
    label='Risk',
    fields=[
        FieldDefinitionInput(name='likelihood', type=FieldType.NUMBER, required=True, filterable=True),
        FieldDefinitionInput(name='impact', type=FieldType.NUMBER, required=True, filterable=True),
        FieldDefinitionInput(name='weight', type=FieldType.NUMBER, default=1),
        FieldDefinitionInput(name='treatment', type=FieldType.CHOICE, choices=['accept', 'mitigate', 'transfer', 'avoid'], filterable=True),
        FieldDefinitionInput(name='owner', type=FieldType.PERSON, filterable=True),
        FieldDefinitionInput(name='ticket', type=FieldType.REFERENCE, system='jira'),
    ],
    states=[
        StateDefinition(id=DRAFT, name='draft', initial=True),
        StateDefinition(id=ASSESSED, name='assessed'),
        StateDefinition(id=TREATED, name='treated'),
        StateDefinition(id=CLOSED, name='closed', final=True),
    ],
    transitions=[
        TransitionDefinition(from_state=DRAFT, to_state=ASSESSED, by=['role:risk_assessor']),
        TransitionDefinition(from_state=ASSESSED, to_state=TREATED, by=['field:owner'], reason='required'),
        TransitionDefinition(from_state=TREATED, to_state=CLOSED, requires_approval=True),
    ],
)
```

```typescript
import { FieldType, type TypeDefinitionInput } from "@ignite-ember/doc-chain";

const newId = () => crypto.randomUUID().replaceAll("-", "");   // ids: 32 hex digits, permanent
const [DRAFT, ASSESSED, TREATED, CLOSED] = [newId(), newId(), newId(), newId()];

const typeDef: TypeDefinitionInput = {
  name: "risk",
  label: "Risk",
  fields: [
    { name: "likelihood", type: FieldType.NUMBER, required: true, filterable: true },
    { name: "impact", type: FieldType.NUMBER, required: true, filterable: true },
    { name: "weight", type: FieldType.NUMBER, default: 1 },
    { name: "treatment", type: FieldType.CHOICE, choices: ["accept", "mitigate", "transfer", "avoid"], filterable: true },
    { name: "owner", type: FieldType.PERSON, filterable: true },
    { name: "ticket", type: FieldType.REFERENCE, system: "jira" },
  ],
  states: [
    { id: DRAFT, name: "draft", initial: true },
    { id: ASSESSED, name: "assessed" },
    { id: TREATED, name: "treated" },
    { id: CLOSED, name: "closed", final: true },
  ],
  transitions: [
    { from_state: DRAFT, to_state: ASSESSED, by: ["role:risk_assessor"] },
    { from_state: ASSESSED, to_state: TREATED, by: ["field:owner"], reason: "required" },
    { from_state: TREATED, to_state: CLOSED, requires_approval: true },
  ],
};
```

- **Types belong to a project:** projects differ, and applying the same types to several projects is a few SDK calls.
- **Every type, field, state and transition has a permanent id**, made when it is defined. `name` and `label` can change; stored values and hashes use the id, so a rename never touches history.
- **A document has exactly one type**, chosen when it is created. A document of no type is a `note`, as today: free details, no states.

## Field types

Every field has a `name`, a `type`, and optionally a `label`, a `description`, `required`, a `default` and `filterable` (indexed in the graph). A state or transition given no `id` gets one when the type is saved; give ids yourself, as above, to refer to them in the same definition.

| Type | Holds | Graph property |
|---|---|---|
| `text` | a string; `multiline` for long text | string; a text index when filterable |
| `number` | a decimal with `scale` (digits after the point), never a float | float for range queries; exact decimal as text |
| `date` | a date, or `datetime` with a time | Neo4j date / datetime |
| `boolean` | yes / no | boolean |
| `choice` | one of the type's `choices`; `multiple` for several | string, or a list |
| `person` | a person or an app of the organisation, by id | the id; `multiple` for several |
| `reference` | an outside record: `system` and its `id` (a ticket, an asset) | `"<system>:<id>"`, indexed |
| `link` | a link to something kept elsewhere (a file, a page): `url`, optionally its `sha256` and `expires` | url, hash, expiry |
| `table` | rows, each with typed `columns` (any above but `table` and `json`) | a `:Row` node per row, typed properties |
| `list` | a list of text | list of strings |
| `json` | an object or a list, shaped as you send it; optionally checked against a `json_schema` | JSON text, never indexed |

A condition (in an access rule or a watch) compares a field with `eq`, `ne`, `in`, `lt`, `lte`, `gt`, `gte` or `is_null`; a `table` field is queried by its rows instead, in Cypher.

### Choices: a key, a label, a number, retired

A choice's key never changes: it is what `choices` lists and what documents store. `choice_details` adds to any of them, by key, a `label` people see, a `value` (a number queries read), and `retired`:

```python
from doc_chain.models import ChoiceDetailInput, FieldDefinitionInput, FieldType

FieldDefinitionInput(
    name='classification', type=FieldType.CHOICE,
    choices=['public', 'internal', 'confidential', 'legacy'],
    choice_details=[
        ChoiceDetailInput(key='internal', label='Internal use', value=2),
        ChoiceDetailInput(key='confidential', label='Confidential', value=5),
        ChoiceDetailInput(key='legacy', retired=True),
    ],
)
```

```typescript
import { FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

const classification: FieldDefinitionInput = {
  name: "classification",
  type: FieldType.CHOICE,
  choices: ["public", "internal", "confidential", "legacy"],
  choice_details: [
    { key: "internal", label: "Internal use", value: 2 },
    { key: "confidential", label: "Confidential", value: 5 },
    { key: "legacy", retired: true },
  ],
};
```

- **Relabelling changes no document.** Documents keep the key; the label is what people see.
- **A retired choice stays where it is.** A document that has it keeps it, through any later version; a new value may not take it (`classification: legacy is retired`). At least one choice stays offered, and a default is never retired.
- **Each label is its own.** Two choices of a field never show the same label, in any case.
- **A removed key never comes back.** A key taken off `choices` is kept by DocChain in the field's `removed_choices`, and offering it again is refused: old versions still hold it, signed, so it must keep meaning what it meant. To keep a way back, retire a choice instead of removing it.
- **Fixed choices.** With `fixed_choices` on, the keys, their order, their numbers and their retirement stay as they are, and only labels change. Use it for a set other systems depend on, such as a classification scheme. Only an organisation admin turns it off.
- Table columns take labels and numbers, not retirement.

### A field only some may write

`writers` names who may set a field: people, apps (`app:<id>`) or project groups (`group:<id>`), or the things themselves in the SDK. Anybody else who may write the document writes its other fields; that field keeps its value as it was, whether they leave it out or give it unchanged, and giving it another value is refused.

```python
from doc_chain.models import FieldType

FieldDefinitionInput(name='security_rating', type=FieldType.NUMBER, writers=[rating_feed_app])
```

```typescript
import { FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

const rating: FieldDefinitionInput = { name: "security_rating", type: FieldType.NUMBER, writers: [ratingFeedApp] };
```

An integration that owns a field, such as a security rating or a device's last-seen date, writes it beside what people keep by hand, and neither overwrites the other. Such a field cannot be required, since people could not fill it in.

**Relations, not fields, link documents.** "This risk's control" is a typed relation, pinned to the control's version. `person` and `reference` are fields because what they point at is not a document.

**DocChain keeps no files:** a `link` points at where the file is — an S3 key, a URL, anything. When the link carries the file's `sha256`, that hash is in the version's hash, so the chain proves which file a decision rested on even though DocChain never held it. `expires` is a date like any other, for "what expires this month" queries, and a watch can tell you a set number of days before it comes ([Moments in time](/docs/docchain/moments-in-time)).

**Tables hold many small records in one document.** A survey response is one document of type `response` with a `table` field `answers`: one row per question, columns `question` (a pinned reference to the question document), `value`, `score`, `comment`. People fill it in a draft; publishing commits one version. In the graph each row is a `:Row` node, so "average score per question across responses" is one Cypher query.

### A JSON field, filtered through a path inside it

A `json` field holds structure DocChain doesn't need to know: a vendor's record from another system, a form's answers as the form shaped them. A value inside it is filtered through a computed field that reads one path, `get(vendor, 'country')`, marked `filterable`:

```python
from doc_chain.models import ComputedResult, FieldDefinitionInput, FieldType

FieldDefinitionInput(
    name='vendor', type=FieldType.JSON,
    json_schema={'type': 'object', 'properties': {'country': {'type': 'string'}}, 'required': ['country']},
)
FieldDefinitionInput(
    name='vendor_country', type=FieldType.COMPUTED,
    expression="get(vendor, 'country')", result=ComputedResult.TEXT, filterable=True,
)
```

```typescript
import { ComputedResult, FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

const fields: FieldDefinitionInput[] = [
  {
    name: "vendor",
    type: FieldType.JSON,
    json_schema: { type: "object", properties: { country: { type: "string" } }, required: ["country"] },
  },
  { name: "vendor_country", type: FieldType.COMPUTED, expression: "get(vendor, 'country')", result: ComputedResult.TEXT, filterable: true },
];
```

- **The value** is an object or a list, at most 64 KB and 20 levels deep, kept under the version's hash like any other value.
- **A schema, if given,** is JSON Schema 2020-12, checked on every version. A value that doesn't meet it is refused, saying where (`does not meet its schema at contract/value`). A schema change the current documents wouldn't meet is refused, naming them. No remote `$ref` is ever fetched.
- **Numbers every language writes alike.** A verifier in another language hashes the same JSON, and Python and JavaScript write some numbers differently. So a whole number is kept as one (`5.0` is `5`), and a number they'd write differently (below 0.0001, or past 2^53) is refused: send it as text.
- **Filter on a path, never on the field.** The field itself isn't `filterable`, isn't tested by a rule or a watch, and isn't read by an expression except through `get()`. A path is keys and list places, by dots (`contract.lines.0.price`). A path to nothing is no value; a path to an object or a list refuses the version. When a path changes, every document's value is worked out again, as for any computed field.
- **In the graph** it's JSON text (`r.f_vendor`), returned whole. **In the BI tables** it's `jsonb`, so SQL reads anything inside it, declared or not.

```cypher
MATCH (r:Risk) WHERE r.f_vendor_country = $country
RETURN r.slug AS slug, r.f_vendor AS vendor
```

### A value only one document holds

`unique=True` on a `text`, `number`, `date` or `reference` field (one value, not computed) keeps a value to one document of the type: a contract number, an asset tag, an outside system's id. Text is compared trimmed and in any case.

```python
from doc_chain.models import FieldDefinitionInput, FieldType

FieldDefinitionInput(name='contract_no', type=FieldType.TEXT, unique=True, required=True)
```

```typescript
import { FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

const contractNo: FieldDefinitionInput = { name: "contract_no", type: FieldType.TEXT, unique: true, required: true };
```

- **A taken value is refused** (`409`) when a version sets it. The message names the document holding it ("It is Fire (`<slug>`).") only to a writer who may open that one; anyone else is told only that the value is taken. Two writers racing for one value never both get it.
- **Unique among what is not deleted.** A document's own value is its to keep across its versions. Marking it deleted frees its values for another document; undeleting it takes them back, and is refused (`409`, naming the field) when another document took one meanwhile. A value let go, or held by a purged document, is free again.
- **Made unique while documents share a value,** a field is refused, naming them; settle those first. A rename keeps it unique.

## States and transitions

Each type defines its own states and the transitions between them. A document of that type is always in one state.

- **Who may move it:** `by` lists who may make each transition: `role:<name>`, `field:<person field>` (the person the document names, such as its owner), `group:<id>` (a member of a group of the project or the organisation), `writers`, or anybody who may write it when left out. A `field:` entry also matches the members of a group the field names, so a unit's managers move its documents. A transition names up to 100.
- **Conditions:** `reason` (`optional` / `required`), and `requires_approval` (the head version must be `approved`, see [Decisions and approvals](/docs/docchain/decisions-and-approvals)).
- **Recorded in the ledger.** A transition is an entry in the document's decision ledger with `from`, `to`, who, why, hash-chained like approvals. A state change is not a new version: the content did not change.
- **In the graph:** the state is a property on the document (`state`), indexed, so "every assessment awaiting review" is a filter.

The service checks each transition against the type's definition at the moment it is made: an undefined transition is refused with the allowed ones listed.

**A state can be closed to new relations** (`closed=True` on the state). A document in it keeps everything that relates to it, and a document already relating to it may keep doing so in its later versions, but a new relation to it is refused (`… is closed to new relations`). Use it for what is retired or superseded: a withdrawn control, an old edition. Moving the document out of the state opens it again.

```python
from doc_chain.models import Move

typed = await doc_chain.chain.fields(slug)          # the type, each field's value, the state, and the moves you may make
await doc_chain.chain.move(slug, Move(to='treated', reason='Control in place'))
```

```typescript
const typed = await docChain.chain.fields(slug);   // the type, each field's value, the state, and the moves you may make
await docChain.chain.move(slug, { to: "treated", reason: "Control in place" });
```

## Computed values

A **computed** field is worked out from the document's own fields whenever a version is written, and kept in that version under its hash. It is then read like any field of the type it gives: filtered, compared in access rules and watches, exported to BI.

```python
from doc_chain.models import ComputedResult, FieldType

FieldDefinitionInput(name='score', type=FieldType.COMPUTED, expression='impact * likelihood', result=ComputedResult.NUMBER, filterable=True)
FieldDefinitionInput(name='priority', type=FieldType.COMPUTED, expression="when(value(tier) * impact >= 20, 'high', 'normal')", result=ComputedResult.TEXT)
FieldDefinitionInput(name='average_answer', type=FieldType.COMPUTED, expression='round(avg(answers.score), 1)', result=ComputedResult.NUMBER)
FieldDefinitionInput(name='days_open', type=FieldType.COMPUTED, expression='days_between(opened, closed)', result=ComputedResult.NUMBER)
```

```typescript
import { ComputedResult, FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

const computed: FieldDefinitionInput[] = [
  { name: "score", type: FieldType.COMPUTED, expression: "impact * likelihood", result: ComputedResult.NUMBER, filterable: true },
  { name: "priority", type: FieldType.COMPUTED, expression: "when(value(tier) * impact >= 20, 'high', 'normal')", result: ComputedResult.TEXT },
  { name: "average_answer", type: FieldType.COMPUTED, expression: "round(avg(answers.score), 1)", result: ComputedResult.NUMBER },
  { name: "days_open", type: FieldType.COMPUTED, expression: "days_between(opened, closed)", result: ComputedResult.NUMBER },
];
```

| In an expression | |
|---|---|
| Fields | Any field of the type by name, but tables, links, lists, JSON and other computed fields |
| Arithmetic and logic | `+ - * /`, `< <= > >= == !=`, `and`, `or`, `not` |
| Functions | `when(condition, then, otherwise)`, `min`, `max`, `abs`, `round(x, digits)`, `coalesce(a, b, …)`, `days_between(from, to)` |
| Choices | `value(field)`: the number the chosen choice stands for (its `value`), summed when several are chosen |
| Tables | `sum`, `avg`, `min`, `max`, `count` of a number column: `sum(answers.score)` |
| JSON | `get(field, 'path')`: one value inside a JSON field, by keys and list places (`get(vendor, 'contract.lines.0.price')`) |

- **A missing input makes it missing,** never zero; so does dividing by zero. An expression that can't be worked out for the values given (a date added to a number, say) refuses the version and says so, so a wrong expression is never mistaken for missing data.
- **Nobody writes it.** Nothing but those, and the document's own fields, ever runs.
- **What it reads stays:** a field it reads cannot be removed while it does.
- **As written, and current.** Each version keeps the value it was written with, under its hash: what was shown is what is signed. Everything else shows the current value, worked out from the document's current values under the type as it is now: reads, filters, access rules, watches, the graph and the BI export. So a changed expression, or a changed number behind a choice, reaches every document at once, with no new version written and nothing rewritten. A changed expression that some current document can't work out is refused, naming the documents.

A one-off calculation still belongs in the query:

```cypher
MATCH (r:Risk)
RETURN r.name AS name, r.f_likelihood * r.f_impact * coalesce(r.f_weight, 1) AS score
ORDER BY score DESC
```

## Defining a type from code

`define_type` is safe to call every time your code starts: it makes the type if the project has none of that name, leaves it as it is if nothing changed (no new version), and changes it otherwise, with the usual checks.

```python
from doc_chain.models import FieldDefinitionInput, FieldType, TypeDefinitionInput

ASSET = TypeDefinitionInput(name='asset', fields=[
    FieldDefinitionInput(name='owner_team', type=FieldType.TEXT),
    FieldDefinitionInput(name='impact', type=FieldType.NUMBER, scale=0),
])

defined = await doc_chain.define_type(register, 'asset', ASSET)
print(defined.outcome, defined.type.version)        # created / unchanged / changed
```

```typescript
import { FieldType, type TypeDefinitionInput } from "@ignite-ember/doc-chain";

const ASSET: TypeDefinitionInput = {
  name: "asset",
  fields: [
    { name: "owner_team", type: FieldType.TEXT },
    { name: "impact", type: FieldType.NUMBER, scale: 0 },
  ],
};

const defined = await docChain.defineType(register, "asset", ASSET);
console.log(defined.outcome, defined.type.version);   // created / unchanged / changed
```

**Fields keep their ids by name.** A field, table column or state you send without an id keeps the id of the one with that name, so a definition written out in full each time changes the type instead of replacing its fields, and documents keep their values. Between versions of a type:

- **A field added** is new: documents written before have no value for it (a required one shows "missing" until their next version).
- **A field dropped** is gone from new versions and from what is shown; older versions keep their values, signed in their hash. Re-adding the name later makes a new field, so retire a field (`retired=True`) instead of dropping it when its values should stay in view.
- **A field renamed** keeps its values when you give its id.

## Changing a type while it is in use

Definitions are versioned: every change is recorded with who and when, and each document version records the definition version it was checked against, so the past always reads as it was written.

| Change | What happens |
|---|---|
| Add a field, a choice, a state, a transition | Takes effect at once |
| Make a field required | Existing documents are flagged "missing: …" and need it on their next version |
| Remove a field | Deleted: hidden everywhere, its values kept in the old versions; restorable for 30 days (below) |
| Change an expression, or a choice's number | Every document shows the new computed value at once; no version is written. Refused when a current document can't work it out |
| Change a field's type | Refused when an existing value does not convert, naming the documents that block it |
| Remove a choice or a state in use | Refused while a document's head uses it, naming which; or allowed with a mapping to another |
| Rename | Free: values and hashes use the permanent id; the graph's property and label follow the new name, so Cypher written with the old name needs changing |

The graph follows: a new filterable field gets its index (`CREATE INDEX IF NOT EXISTS FOR (n:Risk) ON (n.f_impact)`), a removed one loses it, and a replica rebuilt from Postgres gets every index from the definitions. A new index fills in the background; queries work meanwhile, slower.

## Access rules on a type

A type can grant access to its documents through **access rules.** See [Access](/docs/docchain/access#access-rules-on-a-type) for the full details. Each rule grants read, write or create to a group, role or app's end users, optionally filtered by conditions on fields, state or reachability through relations.

```python
from doc_chain.models import AccessRuleInput, ConditionInput

TypeDefinitionInput(
    name='contract',
    fields=[...],
    access=[
        AccessRuleInput(who=legal, grants='write'),
        AccessRuleInput(
            who=finance, grants='read', when=ConditionInput(field='value', op='gte', value=100000)
        ),
        AccessRuleInput(who=auditors, grants='read', when=ConditionInput(state=['signed', 'expired'])),
    ],
)
```

```typescript
import type { TypeDefinitionInput } from "@ignite-ember/doc-chain";

const contract: TypeDefinitionInput = {
  name: "contract",
  fields: [/* … */],
  access: [
    { who: legal, grants: "write" },
    { who: finance, grants: "read", when: { field: "value", op: "gte", value: 100000 } },
    { who: auditors, grants: "read", when: { state: ["signed", "expired"] } },
  ],
};
```

## Administering fields

```python
from doc_chain.models import FieldDefinitionInput, FieldType, LibraryFieldChange

# A field defined once for the project, used by several types: the same id, type and choices on each.
await doc_chain.save_library_field(register, 'data_classification', LibraryFieldChange(
    definition=FieldDefinitionInput(name='data_classification', type=FieldType.CHOICE,
                                    choices=['public', 'internal', 'confidential']),
))

FieldDefinitionInput(name='data_classification', type=FieldType.CHOICE, library=True, required=True, group='security')
```

```typescript
import { FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

// A field defined once for the project, used by several types: the same id, type and choices on each.
await docChain.saveLibraryField(register, "data_classification", {
  definition: { name: "data_classification", type: FieldType.CHOICE, choices: ["public", "internal", "confidential"] },
});

const onAType: FieldDefinitionInput = {
  name: "data_classification", type: FieldType.CHOICE, library: true, required: true, group: "security",
};
```

| Setting | What it does |
|---|---|
| `field_groups` on the type, `group` on a field | Named sections the fields are shown in, in order |
| `protected` | Never removed, never given another type; only an organisation admin takes the protection off |
| `retired` | No longer written: every document keeps its value, carried into each new version. Un-retire it to bring it back as it was; remove it from the type to remove it |
| `fixed_choices` | A choice field's keys, order, numbers and retirement stay as they are; only labels change. Only an organisation admin turns it off |
| `library` | The field is the project's library field of that name: its type, choices and expression are the library's, the same on every type using it. The type keeps only `required`, `group`, `protected` and `retired` |

**Changing a library field changes every type using it,** in one change, each through the usual checks: when the documents of one type would not keep their values, nothing changes and the answer names them. A library field some type uses is not removed; `doc_chain.field_library(register)` lists each field with the types using it.

### A deleted field, and bringing it back

A field left out of a type's next definition is deleted, not dropped. It goes from every read, filter, graph property and BI column, and no new version takes a value for it. Its values stay in every old version, signed in its hash, and nothing ever removes them: removing them would break the chain.

The type keeps it in `deleted_fields`, with when and by whom:

```python
kind = await doc_chain.read_type(risk)
for gone in kind.definition.deleted_fields:
    print(gone.field.name, gone.deleted_at, gone.deleted_by)
```

```typescript
const kind = await docChain.readType(risk);
for (const gone of kind.definition.deleted_fields ?? []) {
  console.log(gone.field.name, gone.deleted_at, gone.deleted_by);
}
```

- **Restored within 30 days.** Give the field again, by its name or its id, as the same field type, and it comes back with every document's value.
- **After 30 days it stays deleted.** Its id is refused, and its name makes a new, empty field.
- **Retiring is the other way.** A retired field stays in view with its values, and only new writes stop. Delete a field when it should disappear.

## Deleting keeps history

A document's versions are a hash chain, and a document built on another commits to the exact version it read. So deleting never cuts a chain: it marks. Only the end of a chain is ever removed for good, and a whole chain goes from its end back (C, then B, then A).

- **Delete marks it.** Every version stays and the chain still verifies, but the document leaves every read: opening it, lists, Cypher, search, watches, exports and the BI tables. Its `doc_id` is not written over while it is marked (409), and its unique values are freed (above).
- **Undelete brings it back** as it was: the same versions and hashes, its readers and its type's rules. Its owner, whoever deleted it, or whom a `delete` rule of its type names may undelete it. Nothing purges a deleted document on a timer.
- **Purge removes it for good**, with its versions, text, comments and graph node. It must be marked deleted first, no hold may be on it, and nothing still kept may be built on it. `with_dependents` purges it and everything built on it, ends first, in one go; `dry_run` answers what would be purged, in order, or what blocks it.

```python
await doc_chain.chain.delete(risk)                      # marked: out of every read, every version kept

page = await doc_chain.chain.deleted(limit=50)          # what you may undelete, the latest first
for d in page.documents:
    print(d.title, d.deleted_at, d.deleted_by)

await doc_chain.chain.undelete(risk)                    # back as it was

plan = await doc_chain.chain.purge(control, with_dependents=True, dry_run=True)
print([p.title for p in plan.purged], [(b.title, b.reason) for b in plan.blocked])
if not plan.blocked:
    await doc_chain.chain.purge(control, with_dependents=True)   # ends of the chain first, all or nothing
```

```typescript
await docChain.chain.delete(risk);                      // marked: out of every read, every version kept

const page = await docChain.chain.deleted({ limit: 50 }); // what you may undelete, the latest first
for (const d of page.documents ?? []) {
  console.log(d.title, d.deleted_at, d.deleted_by);
}

await docChain.chain.undelete(risk);                    // back as it was

const plan = await docChain.chain.purge(control, { with_dependents: true, dry_run: true });
console.log(plan.purged?.map((p) => p.title), plan.blocked?.map((b) => [b.title, b.reason]));
if (!plan.blocked?.length) {
  await docChain.chain.purge(control, { with_dependents: true }); // ends of the chain first, all or nothing
}
```

A purge that something blocks is refused (409) and its message names each document and why; nothing is purged.

**Many at once.** The deleted list filters by type (`type_id`) or project (`project_id`), and each entry also says the document's own `doc_id` and its `type_id`. `undelete_many` undeletes each on its own and answers those refused and why; `purge_many` purges many together, ends first, all or nothing.

```python
from doc_chain.models import DeletedSlugs

risks = await doc_chain.chain.deleted(type_id=risk_type)
answer = await doc_chain.chain.undelete_many(DeletedSlugs(slugs=[d.slug for d in risks.documents]))
print(answer.undeleted, [(r.slug, r.reason) for r in answer.refused])

await doc_chain.chain.purge_many(DeletedSlugs(slugs=[old_draft, older_draft]), with_dependents=True)
```

```typescript
const risks = await docChain.chain.deleted({ type_id: riskType });
const answer = await docChain.chain.undeleteMany({ slugs: (risks.documents ?? []).map((d) => d.slug) });
console.log(answer.undeleted, answer.refused?.map((r) => [r.slug, r.reason]));

await docChain.chain.purgeMany({ slugs: [oldDraft, olderDraft] }, { with_dependents: true });
```

### Still known after a purge

A purge leaves a tombstone: its id, its last version's number and hash, and when it was purged, never its title or anything it said. So a reference to it (a relation another version pinned, an id kept in another system) reads "removed", not nothing:

```python
from doc_chain.models import ResolveDocuments

found = await doc_chain.resolve_documents(ResolveDocuments(ids=[control_id, other_id]))
for d in found.documents:
    print(d.id, d.status)   # live, deleted (marked, to whoever may undelete it), removed, or unknown
```

```typescript
const found = await docChain.resolveDocuments({ ids: [controlId, otherId] });
for (const d of found.documents ?? []) {
  console.log(d.id, d.status);   // live, deleted (marked, to whoever may undelete it), removed, or unknown
}
```

A document marked deleted reads `deleted` (when, and its last hash) to whoever may undelete it, and `removed` to anyone else. A document you may not open is `unknown`, exactly as one that never existed.

**For a request to be forgotten,** an organisation admin erases what a purge left; those ids then resolve as `unknown`:

```python
await doc_chain.erase_removed_documents(ResolveDocuments(ids=[deleted_id]))
```

```typescript
await docChain.eraseRemovedDocuments({ ids: [deletedId] });
```
