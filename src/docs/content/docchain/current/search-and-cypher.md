**Search** finds documents by meaning. **Cypher** is a read-only query language for the graph. Both respect access: a person sees only the documents they may open.

## Search by meaning

`dc.graph.search(q='rollback plan', project_id=project)` returns documents ranked by semantic similarity:

```python
found = await dc.graph.search(q='rollback plan', project_id=project)
# [SearchHit(doc_id='d-123', slug='9abc...', title='Rollback plan', n=5, ...)]
```

Search is optional. With no embedder or Neo4j configured, the endpoint answers `available: false`.

**Search respects access.** It works out which documents you may open *before* ranking anything. A vector index cannot answer an access question, so it is never asked to. The result is always a subset of what you may read.

**Search hits the head version only.** Old versions stay addressable by `(doc_id, n)` but never surface in search — otherwise the agent retrieves superseded text.

The archivist uses search to find sources for a new document. The retrieval captures the exact versions returned, recording them as candidate edges.

## Cypher: the graph query language

`dc.graph.cypher(GraphCypherQuery(...))` runs read-only Cypher on the project's graph:

```python
from igni_artifacts_client.models import GraphCypherQuery

query = GraphCypherQuery(
    cypher="""
    MATCH (d:Document {kind: $kind})
    WHERE d.state IN ['open', 'in_progress']
    RETURN d.doc_id AS id, d.name AS name, d.state
    ORDER BY d.created_at DESC
    LIMIT 100
    """,
    parameters={'kind': 'task'},
)
result = await dc.graph.cypher(query)
# CypherAnswer(columns=['id', 'name', 'state'], rows=[['d-123', 'Fix bug', 'open'], ...])
```

Name a project to read one, or leave it out to read every project you may see.

### Graph schema

The graph has:

- **`:Document`** nodes with properties: `doc_id`, `name`, `title`, `kind`, `state`, `created_at`, `created_by`, `head`, `type_id` (if typed).
- **`:<TypeName>`** labels for each document type (e.g., `:Risk`, `:Contract`).
- **`f_<field>`** properties for each filterable field (e.g., `f_impact`, `f_value`).
- **`:Version`** nodes with properties: `doc_id`, `n`, `content_hash`, `created_at`.
- **`:HAS_VERSION`** edges from documents to versions.
- **`:Row`** nodes for table rows, with typed properties from the table's columns.
- **Relation edges** for each relation type (e.g., `:REQUIRES`, `:PART_OF`).
- **`:MEMBER_OF`** edges from people to groups.
- **`:Group`** nodes for project groups.

A `:Document` node with `type_id` has the `:Document` label plus a label for its type.

### Rewritten queries

The service rewrites your query so that every node it can touch is a document you may open:

```cypher
// You write this
MATCH (d:Document) RETURN d.name

// The service runs this (conceptually)
MATCH (d:Document)
WHERE d IN $your_readable_documents
RETURN d.name
```

A lineage path through a document you cannot open stops there. The rewrite is transparent — your Cypher looks the same, but its reach is scoped.

### Limits and what is refused

- **Rows:** returns at most 200 rows.
- **Time:** runs for at most 10 seconds.
- **Statements:** a single statement only; `UNION`, `WITH`, multi-statement queries are refused.
- **Procedure calls:** refused (no `CALL`).
- **Writes:** refused (no `CREATE`, `SET`, `DELETE`, `MERGE`).
- **`LOAD CSV`:** refused.
- **`__igni` parameters:** `__igni.*` parameters are refused (they are reserved).

An over-limit query returns `Busy` (HTTP 429) for time and `Invalid` (HTTP 400) for syntax or feature refusals.

### For the archivist

The archivist's Cypher runs in the same session. `docchain_cypher` and `docchain_ask` tools send a query to `POST /v1/docchain/cypher`. The model's limits are stricter:

- **Time:** at most 10 seconds.
- **Rows:** at most 200 rows.

These are the same limits as the SDK; the model never exceeds them.

### Eventual consistency in Cypher

If you created a document with `X-DocChain-Consistency: eventual`, the graph write happens later. A Cypher query in that session waits for its own writes before running, so a read always sees its own inserts. Other sessions see the results only after the graph write completes.

## The service contract

Every `GET` and `POST` on the graph is read-only:

- `GET /docchain/cypher` and `POST /docchain/cypher`: run a query.
- `GET /docchain/search`: search by meaning.

Writes happen through the documents API, never directly on the graph.
