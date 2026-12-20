Every document belongs to one **project**. A project is what a team's documents have in common: the types they are written as, the groups that read them, the details they carry and the relations between them. A **folder** on a person's machine is bound to a project, so the agent knows where a document it writes there belongs.

## Projects

A project is made by name, unique in the organisation. Nothing makes one silently: the first document action in a folder that has none asks whether to join an existing project or make one with a name you type.

```python
from igni_artifacts_client.models import CreateProject

project = await dc.create_project(CreateProject(name='Risk register'))
found = await dc.find_projects(q='risk')
```

A project defines what its documents may carry:

| | Set by | Page |
|---|---|---|
| Document types: fields, states, transitions, access rules | The project's creator or an organisation admin | [Document types](/docs/docchain/document-types) |
| Groups | The project's creator or an organisation admin | [Groups](/docs/docchain/groups) |
| Details fields: the metadata a note may carry, and their types | The project's creator or an organisation admin, with `dc.set_metadata_schema` | |
| Relation types: the relations its documents may have, and which carry access | The project's creator or an organisation admin, with `dc.graph.set_relation_types` | [Relations](/docs/docchain/relations) |

All of it can be set in code or on DocChain's site, under Projects. Everybody in the organisation sees what a project defines; only its creator and the organisation's admins change it.

## Folders

Each folder on a person's machine is bound to one project; a project can have many folders, on many machines.

- **A clone finds its project.** A fresh clone whose git remote is bound to exactly one project joins it with no question.
- **Otherwise the first document action asks**: join an existing project, or make one.
- **`/docchain project use <name>`** in igni switches a folder's project. New documents are written to the new one.

`dc.bind_folder`, `dc.unbind_folder` and `dc.resolve_folder` do the same from code.

Inside a project, documents sit in folders of their own for people to browse (`dc.tree`, `dc.create_folder`, `dc.place_document`). Those are for finding things; access never comes from where a document sits.

## Across projects

The organisation has one graph, holding every project's documents. A Cypher query names a project to read one, or leaves it out to read every project its caller may see ([Search and Cypher](/docs/docchain/search-and-cypher)). Types and groups belong to their project: a rule of one project's type names that project's groups.
