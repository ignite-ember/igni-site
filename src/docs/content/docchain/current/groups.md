A **group** holds people and apps, scoped to one project. Groups are created by the project's creator, an organisation admin, or the SDK.

## Managing groups

Groups belong to a project. The same people in multiple groups (one per project) is possible but requires separate API calls per project.

A group has:

- `id`: permanent identifier.
- `name`: human-readable name.
- `created_by`: who made it.
- `created_at`: when it was made.
- `members`: list of people and apps in the group.

Members are identified by:

- Person: user id or email address (case-insensitive).
- App: `app:<app id>`.

Adding and removing members are distinct operations. Changes are live: a person loses access to named documents at the moment they leave.

## Using groups

Groups are used by:

- **Document access:** named in a document's readers or writers (`group:<id>`).
- **Type access rules:** named to grant read, write or create on the type's documents (`'who': 'group:<id>'`).
- **Transitions:** `'by': ['group:<id>']` to control who may move a document between states.
- **Approvals:** an approver of a decision (see [Decisions and approvals](/docs/docchain/decisions-and-approvals)).
- **Watches:** `'notify': [f'group:{id}']` to tell a group when something happens (see [Watches](/docs/docchain/watches)).

## Constraints

A group is never deleted while a document or a type names it. The service returns an error if you try to delete a group that is in use.

An approval by a group member counts for the group, and records in the hash-chained ledger which groups it counted for, so leaving the group later does not undo the approval.

A relation may carry access through a group, so a group member may gain access to documents through the type's access rules or through relations, in addition to being named directly.
