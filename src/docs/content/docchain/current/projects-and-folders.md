Every document belongs to one **project**. A project is what a team's documents have in common: the types they are written as, the groups that read them, the details they carry and the relations between them. A **folder** on a person's machine is bound to a project, so the agent knows where a document it writes there belongs.

## Projects

A project is made by name, unique in the organisation. Nothing makes one silently: the first document action in a folder that has none asks whether to join an existing project or make one with a name you type.

```python
from doc_chain.models import CreateProject

project = await doc_chain.create_project(CreateProject(name='Risk register'))
found = await doc_chain.find_projects(q='risk')
```

```typescript
const project = await docChain.createProject({ name: "Risk register" });
const found = await docChain.findProjects({ q: "risk" });
```

A project defines what its documents may carry:

- **Document types**: fields, states, transitions and access rules ([Document types](/docs/docchain/document-types)).
- **Groups**: the project's lists of people and apps ([Groups](/docs/docchain/groups)).
- **Details fields**: the metadata a note may carry, and their types, set with `doc_chain.set_metadata_schema`.
- **Relation types**: the relations its documents may have, and which carry access, set with `doc_chain.graph.set_relation_types` ([Relations](/docs/docchain/relations)).

The project's creator and the organisation's admins set all four, in code or on DocChain's site, under Projects. Everybody in the organisation sees what a project defines; only its creator and the organisation's admins change it.

## Folders

Each folder on a person's machine is bound to one project; a project can have many folders, on many machines.

- **A clone finds its project.** A fresh clone whose git remote is bound to exactly one project joins it with no question.
- **Otherwise the first document action asks**: join an existing project, or make one.
- **`/docchain project use <name>`** in igni switches a folder's project. New documents are written to the new one.

`doc_chain.bind_folder`, `doc_chain.unbind_folder` and `doc_chain.resolve_folder` do the same from code.

Inside a project, documents sit in folders of their own for people to browse (`doc_chain.tree`, `doc_chain.create_folder`, `doc_chain.place_document`). Those are for finding things; access never comes from where a document sits.

## Across projects

The organisation has one graph, holding every project's documents. A Cypher query names a project to read one, or leaves it out to read every project its caller may see ([Search and Cypher](/docs/docchain/search-and-cypher)). Types and groups belong to their project: a rule of one project's type names that project's groups.
