**Access is decided at read time.** A document you may not open looks like one that does not exist. The service compiles access rules when something changes, so the answer is fast when it is asked, and changes take effect instantly.

## Who may read a document

A person may read a document when any of these hold:

- they are the owner;
- they are named in the document's `readers`;
- they are named in the document's `writers` (which also implies read);
- a person field on the document grants them read access;
- a relation carrying access points to another document they may read;
- a type access rule grants them read on this document;
- the document's visibility is `domain` and they share the author's email domain;
- the document's visibility is `public`.

The document's `carried_readers` and `carried_writers` lists (computed) hold the people, apps and groups granted through person fields and relations.

## Who may write a document

A person may write a document when any of these hold:

- they are the owner;
- they are named in the document's `writers`;
- a person field on the document grants them write access;
- a relation carrying access (write) points to another document they may read;
- a type access rule grants them write on this document.

## Access rules on a type

A type can define **access rules** that grant access to all documents of that type, filtered by conditions. Each rule names who it grants, what it grants, and when.

```python
TypeDefinitionInput(
    name='contract',
    fields=[...],
    access=[
        {'who': 'group:<legal>', 'grants': 'write'},
        {'who': 'group:<finance>', 'grants': 'read', 'when': {'field': 'value', 'op': 'gte', 'value': 100000}},
        {'who': 'group:<auditors>', 'grants': 'read', 'when': {'state': ['signed', 'expired']}},
        {'who': 'role:admin', 'grants': 'read'},
    ],
)
```

- **`who`** is a project group (`group:<id>`), an organisation role (`role:<name>`), or an app's end user (`space:<app id>/<their id>`). Not "everyone in the project": a project has no members of its own, and the whole organisation is already a document's visibility.
- **`grants`** is `read`, `write` (which also reads), or `create`. A type with no `create` rule may be created by anybody in the organisation; once it has one, only those its `create` rules name may create documents of it. `create` takes no `when`: there is no document yet to test.
- **`when`** is optional; without it the rule covers every document of the type. It is a small, closed condition language:
  - a **field** of the type: `{'field': 'status', 'in': ['active']}`; `eq`, `in`, `lt`, `lte`, `gt`, `gte` on numbers and dates, and `is_null`;
  - the document's **state**: `{'state': ['open', 'in_review']}`;
  - **reach** along a relation type, any distance: `{'within': {'relation': 'part_of', 'document': '<id>'}}` is true of a document that is `part_of` that document, directly or through others. This scopes a rule to a unit and the units beneath it.

**Rules only grant.** There is no deny: every source of access is joined with OR, and the widest grant wins.

Who may set them: whoever defines the type (the project's creator, an organisation admin, the SDK). Rules are part of the type definition, so every change is kept in its history.

## Person fields that grant access

A person field may grant access with `'grants': 'read'` or `'grants': 'write'`. Whoever the field names on the document's current version reads it, or writes it too.

```python
FieldDefinitionInput(
    name='owner',
    type='person',
    grants='write',
)
```

A new value takes the access from whoever it named before. This is set on the field when the type is defined.

## Relations that carry access

A project marks a relation type as carrying access with `'carries_access': 'read'` or `'carries_access': 'write'`. A document related by that type to another gets that one's readers (or its readers and writers) too, however far the chain of such relations goes, cycles included.

```python
{
    'name': 'part_of',
    'carries_access': 'read',
}
```

Only confirmed relations of current versions carry; only named people, apps, end users and groups are carried, never how widely a document is shared. Changes to the target document's access recompute the carrier's carried access at once.

## Groups

A project has its own **groups**, holding people and apps. A group is named in:

- a document's readers or writers: `group:<id>`;
- type access rules: `{'who': 'group:<id>', 'grants': 'read'}`;
- transitions: `{'by': ['group:<id>']}`;
- approvals: an approver of a decision;
- watches: `notify: [f'group:{committee}']`.

A person's groups are read on every access check, so whoever leaves a group loses what it gave them at once. A group is never deleted while a document or a type names it.

## Roles

Organisation roles (`role:<name>`) grant access through type rules and transitions. The role comes from igni; DocChain only consults it.

## End users of an app

One of an app's spaces is `space:<app id>/<their id>`, from the token igni signs for it. Somebody outside the organisation, never added to igni: they get nothing from igni and nothing shared with the whole organisation, only what names them or a group they are in. They read, write, approve and move documents like anybody named, under their own identity in the ledger.

An app's space is immutable. If the app stops using a space (a user is deleted), the space and its access to documents remain.

## "Who has access and why"

`GET /docchain/shared/{slug}/who-has-access` lists everyone with access to a document, each with its reason:

```json
{
  "access": [
    {"identity": "alice@acme.test", "name": "Alice", "reason": "owner"},
    {"identity": "legal", "name": "Legal team", "reason": "group: legal"},
    {"identity": "bob@acme.test", "name": "Bob", "reason": "field: owner names them"},
    {"identity": "eng", "name": "Engineering", "reason": "relation: part_of → Engineering org"},
    {"identity": "finance", "name": "Finance", "reason": "type rule 2: value ≥ 100000"}
  ]
}
```

This lists everyone named directly on the document, everyone in a named group (at the moment of the query), and everyone named by type rules (taking conditions into account).

## The access log

When access to a document changes, the service records who gained or lost what, why, and what caused it. `GET /docchain/shared/{slug}/access-log` lists changes:

```json
{
  "log": [
    {"identity": "charlie@acme.test", "name": "Charlie", "change": "gained", "can": "read", "cause": "added to group: legal", "by": "alice@acme.test", "at": "2026-12-20T10:00:00Z"},
    {"identity": "dave@acme.test", "name": "Dave", "change": "lost", "can": "write", "cause": "removed from document writers", "by": "alice@acme.test", "at": "2026-12-20T10:01:00Z"}
  ]
}
```

The log tracks *access* that changed, not only the settings that changed it, which is what an auditor asks about.

## Building a structure from documents

A customer builds whatever structure they need from their own types. An org tree is a `team` type with a `part_of` relation that carries access. Folders, programmes, and client engagements are other examples. DocChain only follows the relations it was told carry access; it never knows they are an org tree.
