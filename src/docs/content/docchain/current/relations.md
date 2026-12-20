**Relations** are typed, named connections between documents within a project. A relation links two documents and can be pinned to specific versions. Relations are defined per project and can carry access or other semantics.

## Relation types

Each project defines its own relation types. A relation type has:

- `name`: the identifier (e.g., `requires`, `mitigates`, `part_of`).
- `label`: human-readable name (e.g., "Requires").
- `carries_access`: optionally `read` or `write`, making the relation carry access from one document to another (see [Access](/docs/docchain/access)).
- `reverse_name`: (optional) the name of the reverse direction (e.g., `required_by`).

```python
{
    'name': 'part_of',
    'label': 'Part of',
    'carries_access': 'read',
    'reverse_name': 'contains',
}
```

## Creating relations

A document can relate to another using an SDK call or through the app. The relation records:

```json
{
  "id": "r-123",
  "from_doc_id": "d-234",
  "to_doc_id": "d-567",
  "type": "requires",
  "pinned_from_n": 3,
  "pinned_to_n": 5,
  "state": "confirmed",
  "created_by": "alice@acme.test",
  "created_at": "2026-12-20T10:00:00Z"
}
```

- `pinned_from_n` and `pinned_to_n`: the versions each document was at when the relation was created.
- `state`: `candidate` (inferred from reads), `confirmed` (explicitly created), or `dismissed`.

Relations are stored only within a project. Cross-project references are `reference` fields or external links, not relations.

## State and confirmation

Relations have states like lineage edges:

- **Candidate:** inferred from the agent's read of a document.
- **Confirmed:** explicitly created by a person or through the API.
- **Dismissed:** a candidate that was reviewed and rejected.

Only confirmed relations carry access or are visible in queries.

## Querying relations

Relations appear in the graph as edges:

```cypher
MATCH (d1:Document {doc_id: '<id>'})-[r:REQUIRES]-(d2:Document)
RETURN d2.name, d2.state
```

The relation type becomes the edge label (`:REQUIRES`, `:PART_OF`, etc.). Relation names are restricted to safe identifiers so they can be used in Cypher.

## Bidirectional traversal

A relation can be traversed in both directions. If a type has a `reverse_name`, the reverse is explicitly named. Otherwise, Cypher traverses with `(doc1)-[r:TYPE]-(doc2)` for either direction, or `(doc1)-[r:TYPE]->(doc2)` for a specific direction.

## Access through relations

When a relation type carries access, a document related by that type to another gets the access of the target document. This propagates through chains:

```
Document A (readers: legal team)
  ↓ [requires, carries_access: read]
Document B (readers: none, but inherits from A)
  ↓ [requires, carries_access: read]
Document C (readers: none, but inherits from A and B)
```

Document B and C both gain the legal team as readers, through the chain of relations.

Only confirmed relations carry access. Changes to the target document's access recompute the carrier's carried access at once.

## In search and Cypher

Relations are part of the graph and queryable through the SDK's `graph.cypher` and `graph.search`. The search text does not examine relation types, only document content; to find documents related to something, use Cypher:

```python
query = GraphCypherQuery(
    cypher="""
    MATCH (q:Question {slug: $slug})-[:ANSWERED_BY]-(r:Response)
    RETURN r.doc_id, r.slug, r.title, r.state
    """,
    parameters={'slug': found.hits[0].slug},
)
responses = await dc.graph.cypher(query)
```
