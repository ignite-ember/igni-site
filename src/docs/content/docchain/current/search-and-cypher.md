**Search** finds documents by meaning. **Cypher** asks the documents graph anything else: your own read-only queries, with your own parameters. Both only ever reach documents the caller may open.

## Search by meaning

```python
found = await doc_chain.graph.search(q='rollback plan', project_id=project)
for hit in found.hits:
    print(hit.title, hit.slug)

near = await doc_chain.graph.similar(slug)     # the documents closest in meaning to one
```

```typescript
const found = await docChain.graph.search({ q: "rollback plan", project_id: project });
for (const hit of found.hits ?? []) {
  console.log(hit.title, hit.slug);
}

const near = await docChain.graph.similar(slug);   // the documents closest in meaning to one
```

Search needs the organisation's graph and an embedder. Without them, documents still publish, open and sync, and search answers `available: false`, so a client can say "search is not set up here" rather than "nothing found".

**Access first, then ranking.** Search works out which documents the caller may open before it ranks anything. A vector index cannot answer an access question, so it is never asked one: a result is always a document you may read.

**Head versions only.** Old versions stay readable by number, but never surface in search, so nobody is handed superseded text.

`meta=key:value` filters search and project listings by a document's metadata.

## Cypher

```python
from doc_chain.models import GraphCypherQuery

answer = await doc_chain.graph.cypher(GraphCypherQuery(
    cypher=(
        "MATCH (r:Risk) WHERE r.f_impact >= $least AND r.state = 'open' "
        'RETURN r.slug AS slug, r.name AS name, r.f_impact AS impact ORDER BY impact DESC'
    ),
    parameters={'least': 4},
    project_id=register,          # leave it out to read every project you may see
))
for row in answer.rows:
    print(row['slug'], row['name'], row['impact'])
```

```typescript
const answer = await docChain.graph.cypher({
  cypher:
    "MATCH (r:Risk) WHERE r.f_impact >= $least AND r.state = 'open' " +
    "RETURN r.slug AS slug, r.name AS name, r.f_impact AS impact ORDER BY impact DESC",
  parameters: { least: 4 },
  project_id: register,          // leave it out to read every project you may see
});
for (const row of answer.rows ?? []) {
  console.log(row.slug, row.name, row.impact);
}
```

| | |
|---|---|
| **Parameters** | JSON values: strings, numbers, booleans, null, lists and objects. Names are letters, digits and `_`; names beginning `__igni` are the service's own and refused. At most 1 MB in all |
| **Rows** | Up to `max_rows`: 1,000 by default, 10,000 at most, with whole values. `truncated` says more matched |
| **Time** | 30 seconds at most |
| **By meaning** | `semantic_query` binds its text as `$semantic_query` and its embedding as `$query_vector`, for `vector.similarity.cosine(c.embedding, $query_vector)` |
| **Refused** | Writes, procedure calls (`CALL`), `LOAD CSV`, more than one statement, and a parameter the query uses but you did not pass. Each is `Invalid`, with the reason |

**Filtered to what you may open.** The service rewrites the query before it runs, so every node it can reach is a document the caller may open. A lineage path through a document you cannot open stops there. Your query reads as you wrote it; only its reach is narrowed.

**Name your documents' label.** A node your pattern says is a document, `(d:Document)` or a type's label such as `(r:Risk)`, is looked up by its id among what you may open, so a query costs what you may see, not the size of the graph. A bare `(d)` may also be a version or a cited source, so it's tested against the whole rule node by node. For a reader who may see thousands of documents DocChain also keeps that set ready in the graph, and a query starts from it; it's never read once anything that could change it has been written. See [Scaling the graph](/docs/docchain/scaling-the-graph#what-a-reader-sees-costs-what-they-may-see).

### A list: filtered, sorted, a page at a time

A product's own list (several values per filter, a range, set or unset, a sort) is one query with parameters. `ORDER BY`, `SKIP` and `LIMIT` page through it, always over what the caller may open:

```python
from doc_chain.models import GraphCypherQuery

page = await doc_chain.graph.cypher(GraphCypherQuery(
    cypher=(
        'MATCH (r:Risk) '
        'WHERE r.state IN $states AND r.f_impact >= $least AND r.f_owner IS NOT NULL '
        'RETURN r.slug AS slug, r.name AS name, r.f_impact AS impact '
        'ORDER BY impact DESC, name SKIP $skip LIMIT $size'
    ),
    parameters={'states': ['open', 'assessed'], 'least': 3, 'skip': 50, 'size': 50},   # the second page of 50
    project_id=register,
))
```

```typescript
const page = await docChain.graph.cypher({
  cypher:
    "MATCH (r:Risk) " +
    "WHERE r.state IN $states AND r.f_impact >= $least AND r.f_owner IS NOT NULL " +
    "RETURN r.slug AS slug, r.name AS name, r.f_impact AS impact " +
    "ORDER BY impact DESC, name SKIP $skip LIMIT $size",
  parameters: { states: ["open", "assessed"], least: 3, skip: 50, size: 50 },   // the second page of 50
  project_id: register,
});
```

Mark the fields a list filters or sorts on `filterable`, so the graph has an index for them. A saved query (below) keeps such a list's query in one place.

### A dashboard's queries, together

`doc_chain.graph.cypher_many` runs up to 20 queries as one: what the caller may see is worked out once and every query is answered from it, so ten widgets cost one pass over everything, not ten. Each answer is what `cypher` gives for that query alone; one refused says why in its own `error`, and the others still run.

```python
from doc_chain.models import BatchedQuery, GraphCypherBatch

answers = await doc_chain.graph.cypher_many(GraphCypherBatch(project_id=register, queries=[
    BatchedQuery(cypher='MATCH (r:Risk) RETURN r.state AS state, count(*) AS n'),
    BatchedQuery(cypher='MATCH (r:Risk) WHERE r.f_impact >= $least RETURN r.name AS name', parameters={'least': 4}),
]))
```

```typescript
const answers = await docChain.graph.cypherMany({
  project_id: register,
  queries: [
    { cypher: "MATCH (r:Risk) RETURN r.state AS state, count(*) AS n" },
    { cypher: "MATCH (r:Risk) WHERE r.f_impact >= $least RETURN r.name AS name", parameters: { least: 4 } },
  ],
});
```

In a batch, name every column (`RETURN a.name AS name`), and drop repeats with `DISTINCT` rather than a `UNION` (`UNION ALL` is fine).

### Busy

Queries over everything a caller may see are bounded per graph server. A busy one is answered `429` with `Retry-After`; the client waits as told and asks again a few times, then raises `Busy`, whose `retry_after` says how long to wait.

## The graph a query may name

These names are a contract: they stay, and renaming or removing one is a breaking change announced in the release notes. Anything not listed is DocChain's own and may change; don't depend on it.

### Nodes

| Label | What it is | Properties |
|---|---|---|
| `:Document` | One document | `doc_id`, `slug`, `name`, `kind`, `author`, `head_n` (its newest version), `created_at`, `updated_at`, `state` (a typed document's state, by name), `visibility` |
| `:<Type>` | Also on a document of that type: the type's name in CamelCase (`risk_score` → `:RiskScore`) | `f_<field>`: each field's value |
| `:Version` | One version of a document | `version_id` (`<doc_id>::<n>`), `doc_id`, `n`, `head` (true on the newest), `content`, `content_hash`, `author`, `created_at` |
| `:Chunk` | A passage of a head version | `chunk_id`, `doc_id`, `version_n`, `ordinal`, `text`, `line_from`, `line_to` |
| `:Source` | An outside page or file a version cites | `url`, `title`, `kind` |
| `:Meta` | A metadata pair | `key`, `value` |
| `:Row` | A row of a typed document's table field | `doc_id`, `field`, `i` (its place), `c_<column>`: each cell |

**Field values** (`f_<field>`, `c_<column>`): a number is a float, with its exact decimal also as `f_<field>_exact` (text); a date is a date, or a datetime when the field has a time; a choice is its value, or a list when the field allows several; a person is the person's id; a reference is `<system>:<id>`; a link is its URL, with `f_<field>_sha256` and `f_<field>_expires` when given. A field left empty has no property.

### Relationships

| Type | From → to | Properties |
|---|---|---|
| `HAS_VERSION` | `:Document` → `:Version` | |
| `HAS_CHUNK` | `:Version` → `:Chunk` | |
| `CITES` | `:Version` → `:Source` | |
| `DERIVED_FROM` | `:Version` → `:Version` (built on, pinned), and `:Chunk` → `:Chunk` (drew on) | `state`, `pinned_n` (versions) |
| `RELATES` | `:Document` → `:Document` | `type` (the relation type's name), `state` (`confirmed` counts), `weight`, `target_n` |
| `HAS_META` | `:Document` → `:Meta` | |
| `HAS_ROW` | `:Document` → `:Row` | |

People, groups, types, projects and the facts access is decided from are not part of it: a query never reaches them, and they may change without notice. Neither are properties beginning `__igni`, nor embeddings.

## Queries that last

- Pass values as parameters (`$risk`), never by building the text: the query is then one plan the database reuses.
- Name every column.
- A query with no document to start from costs everything its caller may see. Ask a dashboard's queries together.

## Saved queries

A project keeps named queries, so a metric is defined once and every report, script and dashboard runs the same one. Its creator or an organisation admin saves read-only Cypher by name, every `$parameter` declared with its default; anybody runs it, over what they may open in the project, with parameters of their own over the defaults.

```python
from doc_chain.models import RunSavedQuery, SavedQuery

await doc_chain.graph.save_query(register, 'high_risks', SavedQuery(
    description='Risks at or above an impact, highest first',
    cypher='MATCH (r:Risk) WHERE r.f_impact >= $at_least RETURN r.name AS name, r.f_impact AS impact ORDER BY impact DESC',
    parameters={'at_least': 4},
))

answer = await doc_chain.graph.run_query(register, 'high_risks', RunSavedQuery(parameters={'at_least': 5}))
saved = await doc_chain.graph.queries(register)
```

```typescript
await docChain.graph.saveQuery(register, "high_risks", {
  description: "Risks at or above an impact, highest first",
  cypher: "MATCH (r:Risk) WHERE r.f_impact >= $at_least RETURN r.name AS name, r.f_impact AS impact ORDER BY impact DESC",
  parameters: { at_least: 4 },
});

const answer = await docChain.graph.runQuery(register, "high_risks", { parameters: { at_least: 5 } });
const saved = await docChain.graph.queries(register);
```

- **Checked when saved, as it will run:** a write, a procedure or an undeclared parameter is refused then, with the sentence a run would give.
- **A run passes only the declared parameters;** another name is refused.
- **Changed against the version read** (`if_version`), and removed with `doc_chain.graph.remove_query`.
- **Over every project:** `every_project=True` on a run (or a batch of them) answers over what the caller may open in every project of the organisation, not only the query's own: `RunSavedQuery(every_project=True)`, `{ every_project: true }`. It's still saved in, and changed by the rules of, its project.
- **Who else may save them:** the project's creator or an organisation admin names them, as people, apps or groups: `doc_chain.set_saved_query_savers(register, SavedQuerySavers(saver_ids=[analysts]))`. Empty means only the creator and admins.

### A dashboard's saved queries, together

`doc_chain.graph.run_queries` runs up to 20 of a project's saved queries as one, like `cypher_many` does for queries you write: what the caller may see is worked out once, and each query gets its own answer, or its own `error`.

```python
from doc_chain.models import BatchedSavedQuery, SavedQueryBatch

answers = await doc_chain.graph.run_queries(register, SavedQueryBatch(queries=[
    BatchedSavedQuery(name='high_risks', parameters={'at_least': 5}),
    BatchedSavedQuery(name='risks_by_state'),
]))
for answer in answers.answers:
    print(answer.error or answer.rows)
```

```typescript
const answers = await docChain.graph.runQueries(register, {
  queries: [{ name: "high_risks", parameters: { at_least: 5 } }, { name: "risks_by_state" }],
});
for (const answer of answers.answers) {
  console.log(answer.error || answer.rows);
}
```

### Reads don't count towards the licence

Running Cypher (`cypher`, `cypher_many`), running one saved query (`run_query`) and starting an [export](/docs/docchain/exports) are reads, like opening a document. A read-only licence allows them, and they count nobody towards the licence's band of people who change documents.

## The archivist's Cypher

The agent in igni has its own Cypher tool, through the same rewrite, with tighter limits made for a model: 200 rows, cells cut to 600 characters, 10 seconds. See [The archivist](/docs/docchain/the-archivist).
