A **project** is a container for documents, their types, their groups, and their graph. A **folder** is a binding between a local directory and a project. Every document lives in exactly one project.

## Projects

A project is created by name, unique in the organisation. Each folder on a person's machine is bound to one project. A project can have many folders bound to it; people on the same project see each other's documents and can relate them.

A fresh clone whose `.git/config` remote is bound to exactly one project joins it with no question. If the clone has no remote, or multiple remotes, or a remote bound to a different project, the first document action asks: join an existing project, or create one with a name you type. Nothing is created silently.

`/docchain project use <name>` switches a folder's project. This changes where new documents are written, and which documents the extension can reach.

### Project metadata

Each project records:

- `name`: unique in the organisation; lowercase identifier with underscore.
- `created_by`: the person who created it.
- `created_at`: when it was created.
- `type_definitions`: the types defined in this project, with their fields, states and transitions.
- `relation_types`: the named relations (links) between documents; which ones carry access.
- `groups`: the project's own groups, holding people and apps; not shared with other projects.

### Folders

A folder binding stores:

- `folder_path`: the local directory bound to the project.
- `project_id`: the project it is bound to.
- `git_remote`: the git remote (optional) used to identify the project on clone.
- `created_at`: when the binding was made.

A person may bind many folders to the same project, and many folders to different projects on the same machine. The binding is per-folder, not per-clone.

### Finding a project

When `/docchain` runs in a folder for the first time, it looks for the project:

1. If the folder's `.git/config` has exactly one remote, ask the service which project it is bound to.
2. If the folder has no `.git` or no remote (not a clone), or multiple remotes, ask the person: which project?
3. The person may choose an existing project by name, or type a new one to create.

Once bound, the folder keeps the project id locally. Future runs use it without asking.

Rebinding a folder is explicit: `/docchain project use <name>`.

## Groups

A project has its own **groups**, holding people and apps. Groups are created by:

- the project's creator (the person who made it);
- an organisation admin;
- the SDK.

A group is never deleted while a document or a type names it. An approval by a group member counts for the group, and records in the hash-chained ledger which groups it counted for, so leaving the group later does not undo it.

A group belonging to one project is not visible to another project. The same people in multiple groups (one per project) is a few SDK calls, not a shared group.

Groups are used by:

- **Document access:** named in a document's readers or writers.
- **Type access rules:** named to grant read, write or create on the type's documents.
- **Transitions:** `by: ["group:<id>"]` to control who may move a document between states.
- **Approvals:** an approver of a decision.
- **Watches:** `notify: [f"group:{committee}"]` to tell a group when something happens.

### Member changes are live

A person's groups are read on every access check, so whoever leaves a group loses what it gave them at once. Adding someone to a group gives them access to all documents and rules that name it immediately.

## Sharing across projects

Derivation edges (lineage) live inside one project's Neo4j DB. A document that arrives from elsewhere — a teammate's shared doc, an import — lands as a **copy** carrying `origin` (url + document id + version) as a property. It is not a live link and will never go stale against its source.

That is the accepted cost of not introducing global identity. Cross-project derivation is deliberately out of scope and expensive to add later — it needs global identity, which is why it is called out here.

A relation between documents in different projects is not stored. If a document links to another project's document, it is a reference link (a URL), not a relation.
