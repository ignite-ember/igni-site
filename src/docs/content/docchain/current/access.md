**Access is decided at read time.** A document you may not open looks like one that does not exist. The service compiles access rules when something changes, so the answer is fast when it is asked, and changes take effect instantly.

## Who may read a document

A person may read a document when any of these hold:

- they are the owner;
- they, or a group they are in, are named in the document's audience (visibility `users`);
- they, or a group they are in, are named in the document's `writers` (writing implies reading);
- a person field on the document names them and grants read or write;
- a relation that carries access links the document to one they may read;
- a type access rule grants them read or write on this document;
- the document is shared with the organisation (visibility `organisation`) and they are in it (an app's end user is not);
- the document is shared with the author's email domain (visibility `domain`) and their address is on it;
- the document is `public`: anybody with the link, signed in or not, reads it.

## Who may write a document

A person may write a document when any of these hold:

- they are the owner;
- they are named in the document's `writers`;
- a person field on the document grants them write access;
- a relation that carries write access links the document to one they may write;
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

- **`who`** is a project group (`group:<id>`), an organisation role (`role:<name>`), or an app's end user (`space:<app id>/<their id>`). Not "everyone in the project": a project has no members of its own, and the whole organisation is already a document's visibility.
- **`grants`** is `read`, `write` (which also reads), or `create`. A type with no `create` rule may be created by anybody in the organisation; once it has one, only those its `create` rules name may create documents of it. `create` takes no `when`: there is no document yet to test.
- **`when`** is optional; without it the rule covers every document of the type. It is a small, closed condition language:
  - a **field** of the type: `ConditionInput(field='status', op='in', value=['active'])`, with `op` one of `eq`, `ne`, `in`, `lt`, `lte`, `gt`, `gte` (on numbers and dates) and `is_null`;
  - the document's **state**: `ConditionInput(state=['open', 'in_review'])`, by the states' names;
  - **reach** along a relation type, any distance: `ConditionInput(within=Within(relation='part_of', document=unit_id))` is true of a document that is `part_of` that document, directly or through others. This scopes a rule to a unit and the units beneath it;
  - and these combined with `ConditionInput(all=[…])`, `any=[…]` or `not_=…` (`not` on the wire).

**Rules only grant.** There is no deny: every source of access is joined with OR, and the widest grant wins.

Who may set them: whoever defines the type (the project's creator, an organisation admin, the SDK). Rules are part of the type definition, so every change is kept in its history.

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

## Groups

A project has its own **groups**, holding people and apps. A group is named in:

- a document's readers or writers: `group:<id>`;
- type access rules: `{'who': 'group:<id>', 'grants': 'read'}`;
- transitions: `{'by': ['group:<id>']}`;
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
    print(holder.name, holder.can, holder.why)     # can is 'read' or 'write'; why lists every reason
```

```typescript
for (const holder of (await docChain.chain.whoHasAccess(slug)).people ?? []) {
  console.log(holder.name, holder.can, holder.why);   // can is "read" or "write"; why lists every reason
}
```

Anybody who may read the document may ask. It names people, apps, groups, roles and end users, each with what they may do and every reason they may: named on the document, its owner, a group rule, a field, a relation that carries access. In the igni app it is the document's "Who has access" panel. An organisation's admins see it for every document on DocChain's site.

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
