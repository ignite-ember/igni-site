A **group** is a list of people and apps: a risk committee, the legal team, the reviewers of a programme. Rules, documents, transitions and watches name the group, and its members change in one place. A group belongs to a project, or to the whole organisation (below).

## Making and filling one

The project's creator or an organisation admin makes and changes groups, in code or on DocChain's site (a project's page, then the group). Everybody in the organisation can read them.

```python
from doc_chain.models import AddMember, GroupName

committee = await doc_chain.create_group(project_id, GroupName(name='risk_committee', label='Risk committee'))
await doc_chain.add_group_member(committee, AddMember(member='ana@acme.example'))   # a person, by address or user id
await doc_chain.add_group_member(committee, AddMember(member='app:intake-bot'))     # an app
await doc_chain.remove_group_member(committee, 'ana@acme.example')

for change in (await doc_chain.group_history(committee)).changes:
    print(change.at, change.by, change.action, change.subject)
```

```typescript
const committee = await docChain.createGroup(projectId, { name: "risk_committee", label: "Risk committee" });
await docChain.addGroupMember(committee, { member: "ana@acme.example" });   // a person, by address or user id
await docChain.addGroupMember(committee, { member: "app:intake-bot" });     // an app
await docChain.removeGroupMember(committee, "ana@acme.example");

for (const change of (await docChain.groupHistory(committee)).changes ?? []) {
  console.log(change.at, change.by, change.action, change.subject);
}
```

A group has a permanent `id`, a `name` (lowercase letters, digits and `_`, starting with a letter; unique in the project) and a `label` for people to read. `rename_group` changes the name and label; the id, and everything that names the group by it, stays. Every change is kept in the group's history: who made it, renamed it, added or removed whom, and when.

## An organisation's own groups

Some lists belong to no one project: the people who hold a role, such as risk viewers or auditors, named in every project the organisation has. An organisation admin makes these groups and manages their members; anybody in the organisation reads them.

```python
from doc_chain.models import AddMember, GroupName

auditors = await doc_chain.create_org_group(GroupName(name='auditors', label='Auditors'))
await doc_chain.add_group_member(auditors, AddMember(member='ana@acme.example'))

for group in (await doc_chain.list_org_groups()).groups:
    print(group.name, group.members)
```

```typescript
const auditors = await docChain.createOrgGroup({ name: "auditors", label: "Auditors" });
await docChain.addGroupMember(auditors, { member: "ana@acme.example" });

for (const group of (await docChain.listOrgGroups()).groups ?? []) {
  console.log(group.name, group.members);
}
```

- **Named in any project,** everywhere a project's group is: a document's readers or writers, a type's rule, a transition, an approval policy, a watch, and a person field.
- **Its `project_id` is empty.** Its name is unique among the organisation's own groups; a project may still have a group of the same name.
- **In a person field** (`owner = group:<id>`), the group's members are the field's people. So who holds a role in a unit is a group's membership, changed without a new version of the unit's document. With a [carrying rule](/docs/docchain/access#carrying-by-named-fields), the members read what reaches the unit.

## Where a group is named

Always as `group:<id>`:

| Where | Means |
|---|---|
| A document's audience or writers | Its members read, or write, that document |
| A type's [access rule](/docs/docchain/access#access-rules-on-a-type) | Its members read, write, create or delete the type's documents, or take one of its actions, where the rule's condition holds |
| A person field | Its members are the field's people: read or write as the field grants, and carried by a [carrying rule](/docs/docchain/access#carrying-by-named-fields) |
| A transition's `by`, directly or through a person field that names it | Its members may make that [transition](/docs/docchain/document-types#states-and-transitions) |
| An approval policy | Its members may approve ([Decisions and approvals](/docs/docchain/decisions-and-approvals)) |
| A watch's `notify` | Its members are told ([Watches](/docs/docchain/watches)) |

## Live, everywhere

A person's groups are read on every access check. Whoever is added to a group has what it gives at once; whoever leaves loses it at once, with nothing recomputed. A watch's events reach the group's members as they are when the events are read.

An approval by a member records which groups it counted for, so leaving the group later does not undo the approval.

## Deleting one

A group is not deleted while a document, or a type's rule or transition, names it: the service refuses and says which. Remove it from those first. A watch naming a deleted group simply tells nobody through it.
