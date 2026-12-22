**DocChain** keeps the documents the agent writes — a design note, an understanding of a subsystem, a decision record — with their versions, comments, drafts, a record of what each version was built on, and a hash chain an auditor can check. It is a paid module: a service you deploy beside igni server, with an igni extension that ships to people's machines.

This page is about what your team gets from DocChain: how documents are written and shared, who may open one, and what versions, comments and lineage do when more than one person is involved. For deployment, see [Running the documents service](/docs/server/running-the-documents-service).

## What DocChain is

Every document lives in the documents service, and only there. The extension on a person's machine holds no store, no graph and no copy. It reaches the service over HTTP as the signed-in person, with a ten-minute token the igni app gets for it. A document is a row in the service from the moment it is written.

A folder's documents belong to a **project**. A project is something people create by name, unique in the organisation. Each folder on a person's machine is bound to one project, and a project can have many folders. A fresh clone whose git remote is bound to exactly one project joins it with no question. Otherwise, the first document action asks: join an existing project, or create one with a name you type. Nothing is created silently. `/docchain project use <name>` switches a folder's project.

## The service and what it needs

Everything above is served by the documents service — DocChain module's own repository — deployed on a hostname of its own such as `https://docchain.example.com`, never a path on igni server. It defaults to port 8100, mounts its API under `/v1`, and serves `/health`, `/ready` and `/version` outside it.

The service has no `users` table. It **checks** user tokens and never issues them: igni server signs them with a key only it holds, and the documents service checks them against the public half igni server publishes, verifying that each names the documents service's own URL as its audience. Names and addresses it asks of igni server's directory. Nothing secret is shared between the two in either direction — the documents service signs its own requests with a key it generated and registered.

It refuses to start without igni server's URL, its own public URL, `IGNI_KEY_ENCRYPTION_KEY` and `POSTGRES_URL`. Each organisation's documents are in a database of their own, beside the service's shared one, and each organisation's drafts and presence live in a Redis database of their own.

igni server does not proxy document traffic. The documents service ships its igni extension through igni server, which hands it to the machines of every group an org admin switched it on for; on a person's machine, the igni app gets the extension a ten-minute token for the documents service, and the extension calls the service directly. What crosses between the two services is the directory, notifications for people's feeds, and igni server's erasure and subject-access requests. A deployment that has approved no documents service simply has no documents, which is a supported configuration.

### Dependencies

- **PostgreSQL:** stores documents, versions, comments, decisions, types, groups and watches, in a database per organisation.
- **Redis:** holds drafts and presence, in a database per organisation.
- **A graph (DozerDB or Neo4j):** each organisation has a graph database of its own, and DocChain is off for an organisation until it has one. With DozerDB or Neo4j Enterprise, many organisations share one server, each in its own database. Neo4j Community holds one database per server. The graph is rebuilt from PostgreSQL whenever needed, so it is never the only copy. The service persists it; a super admin enters its address on the documents service's own site (`/settings` on its hostname, signed in through igni), not in this portal.
- **An embedder** (optional): `embedder_url` enables search by meaning. Without it, documents still publish, open and sync, and search answers `available: false` so a client can say "search is not set up here" instead of "nothing found".

When search is on, it works out which documents you may open *before* ranking anything — a vector index cannot answer an access question, so it is never asked to.

## The archivist and what it does

The extension installs the **archivist**, an agent of its own, with 20 tools including `docchain_search`, `docchain_read`, `docchain_create`, `docchain_revise`, `docchain_lineage`, `docchain_cypher`, `docchain_edit_draft` and `docchain_publish_draft`. It is told to publish a draft only when someone asked it to: writing the draft and publishing it are two acts on purpose, and the second is a decision about what everybody reads.

The extension also replaces four sections of igni's main prompt — what the main agent is told about project knowledge, durable knowledge, reading, and the project's documents — so the main agent knows to hand that work to the archivist.

The archivist's Cypher runs in the service, not on your machine. `docchain_cypher` and `docchain_ask` send a query to `POST /v1/docchain/cypher`. The service runs it in a read-only session and rewrites it first so that every node it can touch is a document the caller may open, in the folder's project. A lineage path through a document you cannot open stops there. Procedure calls, several statements and writes are refused. The archivist's queries run for at most 10 seconds and return at most 200 rows, short enough for a model to read. Your own code has wider limits through the SDK: up to 10,000 rows with whole values, your own `$parameters`, and every project you may open. See [Search and Cypher](/docs/docchain/search-and-cypher).

**Switching it off.** DocChain reaches a group only when an org admin switches its extension on for that group. Switched off, the archivist and its tools are gone, and igni's own prompt tells the agent there is nowhere to file project knowledge this session: it says so plainly rather than promising to record something, and it will not file a codebase convention into your personal memory instead. See [Administering your organisation](/docs/server/administering-your-organisation).

## Key concepts

- **Documents and versions:** A document is a stable identity. Each write appends an immutable version, and the head moves. A document publishes at a chosen version as a read-only snapshot for people to open.
- **Drafts:** Every document has at most one draft, readable by anyone who may read the document, writable by anyone who may append. Publishing the draft is a separate, deliberate act.
- **Projects:** A folder's documents belong to a project. Each project has its own types, groups, details fields and relation types. The graph is the organisation's, across its projects.
- **Document types:** A project defines types with fields, states and transitions. Every document has one type (or is a free-text note).
- **Lineage:** Every version records what documents it was built on — the exact versions, not just names. A confirmed lineage edge holds pinned to that version; candidates come from reads and can be confirmed or dismissed.
- **Relations:** Connections between documents, optionally pinned to versions. Relation types carry information about whether a relation grants access to another document.
- **Groups and access:** A project's own groups hold people and apps. A type or document may name groups, roles, person fields and relations to grant access.
- **Access rules:** Grant read, write or create on a type's documents to groups or roles, optionally filtered by conditions: field values, states, or reachability through relations.
- **Watches:** Tell when documents start or stop meeting a condition, or when a moment comes, such as thirty days before a review is due, and who to notify. Events are kept for a replay window and read through the SDK or sent to a webhook.
- **DocChain's site:** the service's own web pages. Everybody sees the projects and what they define; the organisation's admins also see every document, every way in and every watch.
- **Decisions and approvals:** A document or a transition may require approval. The approvers and their decision are kept in a hash-chained ledger.
- **Search and Cypher:** Search by meaning, or ask the graph anything in read-only Cypher, always narrowed to what the caller may open. A project can save named queries so that everybody runs a metric the same way.
- **Bulk calls:** Publish, version, share or delete up to 1,000 documents in one request, all or nothing, with the same checks as one at a time. A load can also be eventual, written to PostgreSQL at once and to the graph a moment later.
- **Libraries:** One organisation releases a project's documents to others, such as a standards body's controls or a vendor's templates. Each organisation that accepts holds a read-only copy of every release and relates its own documents to it.
- **The BI export:** An organisation's documents in its BI tool, as a table per type and a column per field, kept a second or two behind.

## Proven on a cloud machine

On one 4-core cloud machine running igni server and DocChain, with one DozerDB server holding two organisations, 10,019 documents were loaded in about 10 minutes, released in 4 seconds, and copied into the second organisation in about 13 minutes, with no errors. The PostgreSQL record is the source of truth throughout, and every graph, including replicas, is rebuilt from it. To serve more readers, add graph replicas or move a busy organisation to its own server; see [Scaling the graph](/docs/docchain/scaling-the-graph).

## Licence

DocChain checks the paid modules' licence file itself, offline (`IGNI_LICENCE_FILE`, default `/etc/igni/licence/licence.json`). The states are in [Licensing and evaluations](/docs/server/licensing-and-evaluations).

| Always | Read — still allowed when read-only | Write — refused when read-only |
|---|---|---|
| `/health`, `/ready`, `/version`, `GET /v1/licence`, igni's erasure and export calls, signing in and out of the service's own site, removing an organisation's graph | Every `GET`: documents, versions, comments, lineage, passages, search, projects, the public reader, the comment stream — everything an export reads; the archivist's read-only Cypher; finding a folder's project; pointing an organisation at its graph | Sharing and deleting documents, new versions, drafts, comments and replies, access, audience and owner changes, folders, projects, lineage decisions; the document room's WebSocket, which carries live edits |

A refused request gets `403` with a JSON body naming the module, state and reason, and the header `igni-licence: <state>`. A refused WebSocket is closed with code `4403`. Only people who change something count towards the licence's band; readers are free.

## Where to go next

- **[Documents and versions](/docs/docchain/documents-and-versions)** — publishing, versioning and sharing.
- **[Document types](/docs/docchain/document-types)** — fields, states, transitions and what blocks a type change.
- **[Access](/docs/docchain/access)** — who may open what, and how access is decided.
- **[Watches](/docs/docchain/watches)** — tell when a condition is met.
- **[DocChain's site](/docs/docchain/the-site)** — projects, types and groups, and the admins' whole picture.
- **[The SDK](/docs/docchain/the-sdk)** — using DocChain from your own code.
- **[Bulk operations and consistency](/docs/docchain/bulk-and-consistency)** — many documents in one request.
- **[Libraries](/docs/docchain/libraries)** — releasing documents to other organisations.
- **[Scaling the graph](/docs/docchain/scaling-the-graph)** — replicas, sizing a graph server, and what runs out first.
- **[Limits](/docs/docchain/limits)** — every cap, what happens at it, and the rules easy to miss.
- **[Running the documents service](/docs/server/running-the-documents-service)** — deploying the service.
- **[Administering your organisation](/docs/server/administering-your-organisation)** — switching the extension on for a group.
