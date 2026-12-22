**Access is decided at read time.** A document you may not open looks like one that does not exist. The service compiles access rules when something changes, so the answer is fast when it is asked, and changes take effect instantly.

## Who may read a document

A person may read a document when any of these hold:

- they are the owner;
- they, or a group they are in, are named in the document's audience (visibility `users`);
- they, or a group they are in, are named in the document's `writers` (writing implies reading);
- a person field on the document names them and grants read or write;
- a relation that carries access links the document to one they may read;
- a project's [carrying rule](#carrying-by-named-fields) grants them read or write through a document it reaches;
- a type access rule grants them read or write on this document;
- they are an approver the document's [approval policy](/docs/docchain/decisions-and-approvals) names, while it names them: an approver reads what they decide on, and only reads it;
- the document is shared with the organisation (visibility `organisation`) and they are in it (an app's end user is not);
- the document is shared with the author's email domain (visibility `domain`) and their address is on it;
- the document is `public`: anybody with the link, signed in or not, reads it.

## Who may write a document

A person may write a document when any of these hold:

- they are the owner;
- they are named in the document's `writers`;
- a person field on the document grants them write access;
- a relation that carries write access links the document to one they may write;
- a project's carrying rule grants them write through a document it reaches;
- a type access rule grants them write on this document.

## Access rules on a type

A type can define **access rules** that grant access to all documents of that type, filtered by conditions. Each rule names who it grants, what it grants, and when.

```python
from doc_chain.models import AccessRuleInput, ConditionInput, TypeDefinitionInput

TypeDefinitionInput(
    name='contract',
    fields=[...],
    states=[...],
    access=[
        AccessRuleInput(who=legal, grants='write'),
        AccessRuleInput(
            who=finance, grants='read', when=ConditionInput(field='value', op='gte', value=100000)
        ),
        AccessRuleInput(who=auditors, grants='read', when=ConditionInput(state=['signed', 'expired'])),
        AccessRuleInput(who='role:admin', grants='read'),
    ],
)
```

```typescript
import type { TypeDefinitionInput } from "@ignite-ember/doc-chain";

const definition: TypeDefinitionInput = {
  name: "contract",
  fields: [/* … */],
  states: [/* … */],
  access: [
    { who: legal, grants: "write" },
    { who: finance, grants: "read", when: { field: "value", op: "gte", value: 100000 } },
    { who: auditors, grants: "read", when: { state: ["signed", "expired"] } },
    { who: "role:admin", grants: "read" },
  ],
};
```

- **`who`** is a group of the project or of the organisation (`group:<id>`), an organisation role (`role:<name>`), or an app's end user (`space:<app id>/<their id>`). Not "everyone in the project": a project has no members of its own, and the whole organisation is already a document's visibility.
- **`grants`** is `read`, `write` (which also reads), `create`, `delete`, or one of the type's own actions (`action:<name>`, below).
- **`when`** is optional; without it the rule covers every document of the type. It is a small, closed condition language:
  - a **field** of the type: `ConditionInput(field='status', op='in', value=['active'])`, with `op` one of `eq`, `ne`, `in`, `lt`, `lte`, `gt`, `gte` (on numbers and dates) and `is_null`;
  - the document's **state**: `ConditionInput(state=['open', 'in_review'])`, by the states' names;
  - **reach** along a relation type, any distance: `ConditionInput(within=Within(relation='part_of', document=unit_id))` is true of a document that is `part_of` that document, directly or through others. This scopes a rule to a unit and the units beneath it;
  - and these combined with `ConditionInput(all=[…])`, `any=[…]` or `not_=…` (`not` on the wire).

**Rules only grant.** There is no deny: every source of access is joined with OR, and the widest grant wins.

Who may set them: whoever defines the type (the project's creator, an organisation admin, the SDK). Rules are part of the type definition, so every change is kept in its history.

### Creating, deleting and acting

- **`create`:** a type with no `create` rule may be created by anybody in the organisation; once it has one, only those its `create` rules name may create documents of it. A create rule may say what its creator creates: a document is created empty, so its `when` is tested on the first version's values and the document's first state, and a first version that doesn't meet it is refused (`403`). Whoever an unconditioned create rule also names creates anything. A create rule can't test what a document reaches (`within` is refused): there is nothing to reach yet.
- **`delete`:** names who deletes the type's documents besides their owner, where its `when` holds now, say only drafts. The access log names who deleted.
- **A type's own actions:** a type lists the actions your application offers on its documents, `actions=['respond', 'escalate']`, and a rule grants one: `grants='action:respond'`. A rule may grant only an action its type lists. DocChain doesn't carry an action out; it answers who may take it.

```python
from doc_chain.models import AccessRuleInput, ConditionInput, MayAsked, TypeDefinitionInput

TypeDefinitionInput(
    name='incident',
    actions=['respond'],
    access=[
        AccessRuleInput(who=north_unit, grants='create', when=ConditionInput(field='unit', op='eq', value='north')),
        AccessRuleInput(who=registrars, grants='delete', when=ConditionInput(state=['draft'])),
        AccessRuleInput(who=responders, grants='action:respond', when=ConditionInput(field='severity', op='gte', value=4)),
    ],
    # fields, states, …
)

answer = await doc_chain.graph.may(MayAsked(action='respond', documents=[fire, flood]))
print(answer.allowed, answer.refused)   # the slugs the caller may respond to, and the rest
```

```typescript
import type { MayAnswer, TypeDefinitionInput } from "@ignite-ember/doc-chain";

const incident: TypeDefinitionInput = {
  name: "incident",
  actions: ["respond"],
  access: [
    { who: northUnit, grants: "create", when: { field: "unit", op: "eq", value: "north" } },
    { who: registrars, grants: "delete", when: { state: ["draft"] } },
    { who: responders, grants: "action:respond", when: { field: "severity", op: "gte", value: 4 } },
  ],
  // fields, states, …
};

const answer: MayAnswer = await docChain.graph.may({ action: "respond", documents: [fire, flood] });
console.log(answer.allowed, answer.refused); // the slugs the caller may respond to, and the rest
```

`may` answers for up to 500 documents at a time. Each is allowed when the caller may read it and one of its type's rules grants the action to them with its condition holding now. A document the caller may not read is refused like any other, never told apart.

Only reading and writing are decided in the graph, where what a document reaches is walked. So a `delete` or action rule, like a `create` rule, tests the document's own values and state, and a `within` in its `when` is refused when the type is saved.

#### A person field names who deletes or acts

A `delete` or action rule may name a person field instead of a group or a role: `who='field:owner'` names whoever the document's `owner` field names now, or a member of the group it names. The field must be a person field of the type. Reading and writing through a person field are that field's own `grants` (below), and a create is decided before any field holds a value, so `field:` is refused there.

```python
from doc_chain.models import AccessRuleInput

AccessRuleInput(who='field:owner', grants='action:respond')
AccessRuleInput(who='field:owner', grants='delete', when=ConditionInput(state=['draft']))
```

```typescript
import type { AccessRuleInput } from "@ignite-ember/doc-chain";

const rules: AccessRuleInput[] = [
  { who: "field:owner", grants: "action:respond" },
  { who: "field:owner", grants: "delete", when: { state: ["draft"] } },
];
```

#### An app asks for a person

An app (never one of its spaces) may ask `may` for one of the organisation's people: `person` is their igni user id. It's answered as that person, by who igni's directory says they are now, and only of the documents the app itself may read, so asking never tells an app about a document it may not see. A person asking for somebody else is refused (`403`).

```python
answer = await doc_chain.graph.may(MayAsked(action='respond', documents=[fire, flood], person=ana))
```

```typescript
import type { MayAnswer } from "@ignite-ember/doc-chain";

const forAna: MayAnswer = await docChain.graph.may({ action: "respond", documents: [fire, flood], person: ana });
```

#### Owners who keep to the rules

By default a document's owner always writes, deletes and shares it. `owner_follows_rules=True` on a type takes that away: its documents' owners still read what they own, but write, delete, publish again, set writers and share only as the type's rules (or the document's writers list) let anybody. So an app needn't own every record to keep people from editing outside the rules. It's off unless you set it.

```python
TypeDefinitionInput(name='risk', owner_follows_rules=True, access=[...])
```

```typescript
import type { TypeDefinitionInput } from "@ignite-ember/doc-chain";

const risk: TypeDefinitionInput = { name: "risk", owner_follows_rules: true, access: [] };
```

## Person fields that grant access

A person field may grant access with `'grants': 'read'` or `'grants': 'write'`. Whoever the field names on the document's current version reads it, or writes it too.

```python
from doc_chain.models import FieldType

FieldDefinitionInput(
    name='owner',
    type=FieldType.PERSON,
    grants='write',
)
```

```typescript
import { FieldType, type FieldDefinitionInput } from "@ignite-ember/doc-chain";

const owner: FieldDefinitionInput = {
  name: "owner",
  type: FieldType.PERSON,
  grants: "write",
};
```

A new value takes the access from whoever it named before. This is set on the field when the type is defined.

## Relations that carry access

A project marks a relation type as carrying access with `'carries_access': 'read'` or `'carries_access': 'write'`. A document related by that type to another gets that one's readers (or its readers and writers) too, however far the chain of such relations goes, cycles included.

```python
from doc_chain.models import RelationType, RelationVocabulary

await doc_chain.graph.set_relation_types(project_id, RelationVocabulary(types={
    'part_of': RelationType(description='A unit inside another', carries_access='read'),
    'mitigates': RelationType(description='A control that mitigates a risk'),
}))
```

```typescript
await docChain.graph.setRelationTypes(projectId, {
  types: {
    part_of: { description: "A unit inside another", carries_access: "read" },
    mitigates: { description: "A control that mitigates a risk" },
  },
});
```

The project's creator or an organisation admin sets these, in code or on DocChain's site.

Only confirmed relations of current versions carry; only named people, apps, end users and groups are carried, never how widely a document is shared. Changes to the target document's access recompute the carrier's carried access at once.

## Carrying by named fields

A relation that carries access gives a document *every* reader of the one it reaches. Often that's too much: a unit has risk viewers, survey viewers and managers, and each should read only their own kind of record. A project's **carrying rules** say that: whoever a named person field of one type names reads, or writes, the documents of other types that reach it along named relations.

```python
from doc_chain.models import Carrying, CarryRuleInput

answer = await doc_chain.graph.set_carrying(register, Carrying(rules=[
    CarryRuleInput(to='unit', fields=['risk_viewers', 'risk_managers'], via=['risk_in_unit'], from_=['risk']),
    CarryRuleInput(to='unit', fields=['survey_viewers'], via=['survey_in_unit'], from_=['survey']),
    CarryRuleInput(grants='write', to='unit', fields=['risk_managers'], via=['risk_in_unit'], from_=['risk']),
]))
print(answer.warnings)

rules = await doc_chain.graph.carrying(register)
```

```typescript
import type { Carrying } from "@ignite-ember/doc-chain";

const carrying: Carrying = {
  rules: [
    { to: "unit", fields: ["risk_viewers", "risk_managers"], via: ["risk_in_unit"], from: ["risk"] },
    { to: "unit", fields: ["survey_viewers"], via: ["survey_in_unit"], from: ["survey"] },
    { grants: "write", to: "unit", fields: ["risk_managers"], via: ["risk_in_unit"], from: ["risk"] },
  ],
};
const answer = await docChain.graph.setCarrying(register, carrying);
console.log(answer.warnings);

const rules = await docChain.graph.carrying(register);
```

A person, app or group member named in a `unit`'s `risk_viewers` reads every `risk` related to that unit by a confirmed `risk_in_unit`, and no survey. Put an [organisation group](/docs/docchain/groups#an-organisations-own-groups) in the field and its members read; someone who joins the group reads at once, with no new version of the unit.

| Field | Meaning |
|---|---|
| `grants` | `read` (the default), `write` (which also reads), or `create`, `delete`, `action:<name>` (below) |
| `to` | The type whose documents grant: the one holding the person fields |
| `fields` | The person fields of `to` whose people are granted |
| `via` | The relation types a path may use, towards the `to` document |
| `hops` | How many relations a path may take; `1` by default |
| `from` | The types granted; empty means any type. A `create`, `delete` or action rule names exactly one |
| `when` | On a `create`, `delete` or action rule: what the granted document must meet, as a type's rule says it |

- **Only the end grants.** A document passed on the way grants nothing; only the named fields of the `to` document do.
- **Only the named relation types count,** and only confirmed relations. A proposed relation, or one of another type, never opens a path.
- **Hops.** With `hops=2`, a risk related to a control that is related to the unit is reached too. There is no upper limit. Above 10 the rule is kept and the answer carries a warning: access then reaches further than anyone can picture, and every read costs more.
- **Kept by ids.** Renaming a type, field or relation type never breaks a rule. A field a rule grants through can't be removed, nor a type a rule names deleted, until the rule changes.
- **Its creator's or an admin's.** Only the project's creator or an organisation admin sets a project's carrying rules.
- **Open and list agree.** Opening one document and listing what you may see apply the same rules.
- A relation type that carries access (above) works as before, beside these rules.

### Carrying creating, deleting and actions

A carrying rule may grant `create`, `delete` or one of a type's actions, so a unit's roles carry them without one rule per unit. It names the one type it grants on (`from`); its action must be one of that type's; and its `when` is that type's condition (never `within`). These are decided when they're asked for, not in the graph's read check: deleting and `may` walk from the document; a create walks from what its first version relates it to (that relation is the walk's first hop). A type with a carrying create rule lets anybody publish one and decides on that first version: one that relates it to nothing the person is named on is refused (`403`).

```python
from doc_chain.models import Carrying, CarryRuleInput, ConditionInput

await doc_chain.graph.set_carrying(register, Carrying(rules=[
    CarryRuleInput(to='unit', fields=['risk_viewers'], via=['risk_in_unit'], from_=['risk']),
    CarryRuleInput(grants='create', to='unit', fields=['risk_managers'], via=['risk_in_unit'], from_=['risk']),
    CarryRuleInput(grants='delete', to='unit', fields=['risk_managers'], via=['risk_in_unit'], from_=['risk'],
                   when=ConditionInput(state=['draft'])),
    CarryRuleInput(grants='action:respond', to='unit', fields=['risk_managers'], via=['risk_in_unit'], from_=['risk']),
]))
```

```typescript
import type { Carrying } from "@ignite-ember/doc-chain";

const unitRoles: Carrying = {
  rules: [
    { to: "unit", fields: ["risk_viewers"], via: ["risk_in_unit"], from: ["risk"] },
    { grants: "create", to: "unit", fields: ["risk_managers"], via: ["risk_in_unit"], from: ["risk"] },
    { grants: "delete", to: "unit", fields: ["risk_managers"], via: ["risk_in_unit"], from: ["risk"], when: { state: ["draft"] } },
    { grants: "action:respond", to: "unit", fields: ["risk_managers"], via: ["risk_in_unit"], from: ["risk"] },
  ],
};
await docChain.graph.setCarrying(register, unitRoles);
```

A `read` or `write` carrying rule takes no `when` yet.

## An app keeps a project

An organisation admin may change any project's types, their access rules, relation types, metadata keys and carrying rules. An app that builds its own access on DocChain can keep a project from that. An app that defines the project's types (one that created it) locks it, and from then on only that app changes them: an admin, the creator or another app is refused (`403`). Only the app keeping it lets it go. A person, or an app's space, never keeps a project.

```python
kept = await doc_chain.lock_project(register)
print(kept.locked_by)        # the app keeping it
await doc_chain.unlock_project(register)
```

```typescript
const kept = await docChain.lockProject(register);
console.log(kept.locked_by); // the app keeping it
await docChain.unlockProject(register);
```

## Groups

A project has its own **groups**, holding people and apps, and an organisation has groups of its own that every project names, such as a role a person holds ([Groups](/docs/docchain/groups)). A group is named in:

- a document's readers or writers: `group:<id>`;
- type access rules: `{'who': 'group:<id>', 'grants': 'read'}`;
- a person field, so its members are the field's people;
- transitions: `{'by': ['group:<id>']}`, or `{'by': ['field:owner']}` where the field names a group;
- approvals: an approver of a decision;
- watches: `notify: [committee]`.

A person's groups are read on every access check, so whoever leaves a group loses what it gave them at once. A group is never deleted while a document or a type names it.

## Roles

Organisation roles (`role:<name>`) grant access through type rules and transitions. The role comes from igni; DocChain only consults it.

## End users of an app

One of an app's spaces is `space:<app id>/<their id>`, from the token igni signs for it. Somebody outside the organisation, never added to igni: they get nothing from igni and nothing shared with the whole organisation, only what names them or a group they are in. They read, write, approve and move documents like anybody named, under their own identity in the ledger.

## "Who has access and why"

Everyone with access to a document, and why:

```python
for holder in (await doc_chain.chain.who_has_access(slug)).people:
    print(holder.name, holder.can, holder.why)     # can: read, write, delete or action:<name>; why: every reason
```

```typescript
for (const holder of (await docChain.chain.whoHasAccess(slug)).people ?? []) {
  console.log(holder.name, holder.can, holder.why);   // can: read, write, delete or action:<name>; why: every reason
}
```

Anybody who may read the document may ask. It names people, apps, groups, roles and end users, each with what they may do and every reason they may: named on the document, its owner, a group rule, a field, a relation that carries access. Beside who reads and writes, it lists who may delete the document and take each of its type's actions now (`can` is `delete` or `action:<name>`), each with the type's rule as the reason. In the igni app it is the document's "Who has access" panel. An organisation's admins see it for every document on DocChain's site.

## The access log

When access to a document changes through a rule, a field or a relation, the service records who gained or lost what, and the change that caused it, newest first:

```python
for entry in (await doc_chain.chain.access_log(slug)).entries:
    print(entry.at, entry.name, entry.change, entry.can, entry.cause, entry.by)   # change: 'gained' or 'lost'
```

```typescript
for (const entry of (await docChain.chain.accessLog(slug)).entries ?? []) {
  console.log(entry.at, entry.name, entry.change, entry.can, entry.cause, entry.by);   // change: "gained" or "lost"
}
```

Its writers and the organisation's admins may read it.

The log tracks *access* that changed, not only the settings that changed it, which is what an auditor asks about.

## Building a structure from documents

A customer builds whatever structure they need from their own types. An org tree is a `team` type with a `part_of` relation that carries access. Folders, programmes, and client engagements are other examples. DocChain only follows the relations it was told carry access; it never knows they are an org tree.
