**The SDK** lets you use DocChain from your own code — Python and TypeScript. Everything the page and the archivist do is available through the client: creating documents, running Cypher, reading lineage, setting up watches.

## Installation

Install from PyPI or npm:

```bash
# Python
pip install igni-artifacts-client

# TypeScript / JavaScript
npm install @ignite-ember/artifacts-client
```

## Creating a client

Clients are created for different contexts:

### As a person

```python
from igni_artifacts_client import DocChain

dc = await DocChain.as_person(person, 'https://docchain.example.com')
found = await dc.graph.search(q='rollback', project_id=project)
```

Where `person` is igni-client's `Person` (a session) or `ApiKey`.

### As an app

```python
dc = await DocChain.as_app(app, 'https://docchain.example.com')
```

Where `app` is igni-client's `App`. The app reads and writes as itself, with the access rules of the app identity.

### As an app's space

```python
dc = await DocChain.as_space(space, 'https://docchain.example.com')
```

Where `space` is an app's `Space` (from `app.space(space_id)`). An end user of the app, with their own identity in DocChain.

### Inside igni

```python
dc = await DocChain.inside_igni()
```

Uses the token igni gives an extension or a VM. The service URL comes from igni's configuration.

### With a token supplier

```python
dc = await DocChain.with_token(
    'https://docchain.example.com',
    supply=lambda: load_my_token(),
)
```

For custom token sources.

## Namespaces

The client has three namespaces:

- **`dc.chain`:** one document's chain: versions, drafts, lineage, staleness, holds.
- **`dc.graph`:** the graph across documents: search, Cypher, relations.
- **`dc.watches`:** watches and their events.

Everything else (projects, folders, sharing, comments, groups) is on `dc` itself.

## Examples

### Create and publish a document

```python
from igni_artifacts_client.models import AppendVersion

# Start a document
result = await dc.chain.start(AppendVersion(
    content='# Auth design\n\nThis document describes...',
    base_n=0,
    metadata={'kind': 'design'},
))
print(f'Draft created: {result.draft_n}')

# Publish the draft
published = await dc.chain.publish(slug, base_n=0)
print(f'Version {published.n} published')
```

### Search

```python
found = await dc.graph.search(q='rollback plan', project_id=project)
for hit in found.hits:
    print(f'{hit.title} (v{hit.n}): {hit.slug}')
```

### Read a version and its lineage

```python
versions = await dc.chain.read(slug)
print(f'Head version: {versions.n}')

lineage = await dc.chain.lineage(slug)
for source in lineage.sources:
    print(f'Built on: {source.title} v{source.pinned_n}')
    if source.stale:
        print(f'  → now at v{source.head_version}')
```

### Cypher

```python
from igni_artifacts_client.models import GraphCypherQuery

query = GraphCypherQuery(
    cypher="""
    MATCH (d:Document {kind: $kind})
    WHERE d.state IN ['open', 'in_progress']
    RETURN d.doc_id AS id, d.name AS name, d.state
    """,
    parameters={'kind': 'task'},
)
result = await dc.graph.cypher(query)
for row in result.rows:
    print(f'{row[1]}: {row[2]}')
```

### Create a watch

```python
from igni_artifacts_client.models import NewWatch, ConditionInput

watch = await dc.watches.create(NewWatch(
    name='High risks opened',
    project_id=project,
    type_id=risk_type,
    condition=ConditionInput(
        all=[
            ConditionInput(field='impact', op='gte', value=4),
            ConditionInput(state=['open']),
        ]
    ),
    fires='entering',
    notify=['group:<committee>', 'field:owner'],
))

# Follow events
async for batch in dc.follow_watches(after=0):
    for event in batch.events:
        doc = await dc.chain.read(event.slug)
        print(f'Event on {doc.name}')
```

### Bulk import

```python
from igni_artifacts_client.models import BulkDocuments, BulkDocument

docs = await dc.bulk_documents(
    BulkDocuments(
        project_id=project_id,
        documents=[
            BulkDocument(doc_id='d-1', slug='...'),
            BulkDocument(doc_id='d-2', slug='...'),
        ],
    )
)
```

## Errors

The SDK raises errors:

- **`NotSignedIn`:** token is missing or invalid.
- **`NotAllowed`:** you do not have permission for this.
- **`Conflict`:** the document changed; check `missing` versions and retry.
- **`Invalid`:** input validation failed.
- **`ServiceUnavailable`:** the service is temporarily down.
- **`Busy`:** a query hit the time or row limit.

Catch them by type or by their `.status_code` attribute.

```python
try:
    result = await dc.chain.append(slug, AppendVersion(...))
except Conflict as e:
    # Handle version conflict; e.missing has the versions
    for v in e.missing:
        print(f'Missing v{v.n}')
except NotAllowed as e:
    print(f'Permission denied: {e.detail}')
```

## Context management

Clients manage their own HTTP connection:

```python
async with await DocChain.as_person(...) as dc:
    # Use dc
    result = await dc.graph.search(...)
# Connection closes automatically
```

Or close manually:

```python
dc = await DocChain.as_person(...)
try:
    result = await dc.graph.search(...)
finally:
    await dc.aclose()
```

## TypeScript

The TypeScript SDK has the same structure and methods, with async/await:

```typescript
import { DocChain } from '@ignite-ember/artifacts-client';

const dc = DocChain.asPerson(person, 'https://docchain.example.com');
const found = await dc.graph.search({ q: 'rollback', project_id: project });
for (const hit of found.hits) {
  console.log(`${hit.title} (v${hit.n}): ${hit.slug}`);
}
await dc.aclose();
```

## Documentation

- Full API reference: see the client's `README.md` in the repository (`python/README.md`, `typescript/README.md`).
- Schema classes: each request and response is a Pydantic model (Python) or a TypeScript interface, generated from the service's OpenAPI schema.
