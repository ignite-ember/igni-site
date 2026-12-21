A **group** is a project's list of people and apps: a risk committee, the legal team, the reviewers of a programme. Rules, documents, transitions and watches name the group, and its members change in one place.

## Making and filling one

The project's creator or an organisation admin makes and changes groups, in code or on DocChain's site (a project's page, then the group). Everybody in the organisation can read them.

```python
from doc_chain.models import AddMember, GroupName

committee = await doc_chain.create_group(project_id, GroupName(name='risk-committee', label='Risk committee'))
await doc_chain.add_group_member(committee, AddMember(member='ana@acme.example'))   # a person, by address or user id
await doc_chain.add_group_member(committee, AddMember(member='app:intake-bot'))     # an app
await doc_chain.remove_group_member(committee, 'ana@acme.example')

for change in (await doc_chain.group_history(committee)).changes:
    print(change.at, change.by, change.action, change.subject)
```

```typescript
const committee = await docChain.createGroup(projectId, { name: "risk-committee", label: "Risk committee" });
await docChain.addGroupMember(committee, { member: "ana@acme.example" });   // a person, by address or user id
await docChain.addGroupMember(committee, { member: "app:intake-bot" });     // an app
await docChain.removeGroupMember(committee, "ana@acme.example");

for (const change of (await docChain.groupHistory(committee)).changes ?? []) {
  console.log(change.at, change.by, change.action, change.subject);
}
```

A group has a permanent `id`, a `name` (lowercase, unique in the project) and a `label` for people to read. `rename_group` changes the name and label; the id, and everything that names the group by it, stays. Every change is kept in the group's history: who made it, renamed it, added or removed whom, and when.

## Where a group is named

Always as `group:<id>`:

| Where | Means |
|---|---|
| A document's audience or writers | Its members read, or write, that document |
| A type's [access rule](/docs/docchain/access#access-rules-on-a-type) | Its members read, write or create the type's documents, those the rule's condition holds for |
| A transition's `by` | Its members may make that [transition](/docs/docchain/document-types#states-and-transitions) |
| An approval policy | Its members may approve ([Decisions and approvals](/docs/docchain/decisions-and-approvals)) |
| A watch's `notify` | Its members are told ([Watches](/docs/docchain/watches)) |

## Live, everywhere

A person's groups are read on every access check. Whoever is added to a group has what it gives at once; whoever leaves loses it at once, with nothing recomputed. A watch's events reach the group's members as they are when the events are read.

An approval by a member records which groups it counted for, so leaving the group later does not undo the approval.

## Deleting one

A group is not deleted while one of its project's documents, or a type's rule or transition, names it: the service refuses and says which. Remove it from those first. A watch naming a deleted group simply tells nobody through it.
