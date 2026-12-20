**Bulk** operations load many documents or versions at once. **Consistency** controls when writes reach the graph: immediately (strong) or later (eventual).

## Bulk operations

Bulk operations load documents, versions, or access rules in one request, respecting access:

### Documents

```python
docs = await dc.bulk_documents(
    BulkDocuments(
        project_id=project_id,
        documents=[
            BulkDocument(doc_id='d-1', slug='...'),
            BulkDocument(doc_id='d-2', slug='...'),
        ],
    )
)
# Returns: list of documents you may read
```

The request lists up to 1,000 documents. The response includes only those you may read.

### Versions

```python
versions = await dc.bulk_versions(
    BulkVersions(
        project_id=project_id,
        requests=[
            {'doc_id': 'd-1', 'n': 5},
            {'doc_id': 'd-2', 'n': 3},
        ],
    )
)
```

Up to 1,000 version lookups in one request.

### Access changes

```python
result = await dc.bulk_access(
    BulkAccess(
        documents=[
            BulkDocumentAccess(doc_id='d-1', readers=['alice@acme.test']),
            BulkDocumentAccess(doc_id='d-2', readers=['bob@acme.test'], writers=['alice@acme.test']),
        ],
    )
)
```

Change read and write access on up to 1,000 documents in one transaction. The request specifies the final state (readers and writers list), not additions or removals.

### Deletes

```python
result = await dc.bulk_delete(
    BulkDelete(
        documents=['d-1', 'd-2', 'd-3'],
    )
)
```

Delete up to 1,000 documents in one request. You must own them.

## Limits per operation

| Operation | Limit |
|---|---|
| `BulkDocuments` items | 1,000 |
| `BulkVersions` lookups | 1,000 |
| `BulkAccess` documents | 1,000 |
| `BulkDelete` documents | 1,000 |

Exceeding a limit returns `Invalid` (HTTP 400) naming the limit.

## Consistency

By default, writes are **strong**: they reach Postgres and the graph before the request answers. A bulk load can be **eventual**:

```python
bulk = dc.with_consistency('eventual')
for doc in many_documents:
    result = await bulk.chain.start(doc)
```

Eventual writes are accepted immediately and reach Postgres at once, but the graph write happens asynchronously. The service answers before the graph is updated.

**Within a session, your reads wait for your own writes.** A bulk load with eventual consistency still sees its own inserts when you read later, even though other sessions do not yet:

```python
bulk = dc.with_consistency('eventual')
for page in pages:
    await bulk.chain.start(page)

# This read waits for the bulk load to reach the graph
found = await dc.project_documents(project)
```

## When to use eventual

Eventual is useful for:

- **Bulk imports:** loading hundreds of documents is slow in strong consistency. Eventual is much faster.
- **Background indexing:** a service rebuilding the graph can load in eventual mode.
- **Less critical writes:** a log or a draft version that does not need immediate visibility.

Strong consistency is the default and appropriate for:

- **Important writes:** approvals, decisions, state transitions.
- **Interactive reads:** a person checking what they can see right now.
- **Rules and types:** changing a type definition should be visible at once.

## Waiting for the graph

After a bulk load with eventual consistency, wait for the graph to catch up before relying on queries:

```python
bulk = dc.with_consistency('eventual')
for doc in many_documents:
    await bulk.chain.start(doc)

# Wait for writes to reach the graph by calling bulk client for a read
await bulk.project_documents(project)  # waits; uses `last_change`

# Now queries see the new documents
found = await dc.graph.search(q='something')
```

The `last_change` on the client tracks the newest change an eventual write was given. Reads on that client wait for it.

## Atomicity

Bulk requests are atomic: either all items succeed or none do. If one document in a `BulkAccess` request cannot be accessed, the entire request is refused.

A bulk delete fails if you do not own any of the documents named.

## Rate limits

Bulk requests count as single requests. Creating 1,000 documents through `BulkDocuments` counts as 1 request, not 1,000. Some deployments may limit bulk requests separately from normal API calls; check your server configuration.
