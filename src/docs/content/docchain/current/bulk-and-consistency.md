Loading thousands of documents, or changing who may open hundreds, is a handful of requests, not one per document. And a load that does not need each write in the graph before the next can say so.

## Bulk requests

| Call | What it does |
|---|---|
| `doc_chain.bulk_documents(project_id, BulkDocuments(…))` | Up to 1,000 documents published into a project; each may carry its first content, typed values and relations, and its writers |
| `doc_chain.bulk_versions(BulkVersions(…))` | The next version of up to 1,000 documents, each against its own `base_n` |
| `doc_chain.bulk_access(BulkAccess(…))` | Readers added, and writers set, on up to 1,000 of the caller's documents |
| `doc_chain.bulk_delete(BulkDelete(…))` | Up to 1,000 of the caller's documents deleted |
| `doc_chain.bulk_moves(BulkMoves(…))` | Up to 1,000 typed documents moved along their types' transitions, each by whoever its transition names |

```python
from doc_chain.models import (
    BulkAccess, BulkDelete, BulkDocument, BulkDocumentAccess, BulkDocuments, BulkVersion, BulkVersions,
)

done = await doc_chain.bulk_documents(project_id, BulkDocuments(documents=[
    BulkDocument(doc_id='pricing', title='Pricing', content='# Pricing\n…', writers=['cy@acme.example']),
    BulkDocument(doc_id='roadmap', title='Roadmap', type='plan', content='…', metadata={'quarter': 'Q1'}),
]))

await doc_chain.bulk_versions(BulkVersions(versions=[
    BulkVersion(slug=d, base_n=d.n, content='Next.') for d in done.documents
]))

await doc_chain.bulk_access(BulkAccess(documents=[
    BulkDocumentAccess(slug=done.documents[0], readers=[committee], writers=['cy@acme.example']),
]))

await doc_chain.bulk_delete(BulkDelete(slugs=[done.documents[1]]))
```

```typescript
const done = await docChain.bulkDocuments(projectId, {
  documents: [
    { doc_id: "pricing", title: "Pricing", content: "# Pricing\n…", writers: ["cy@acme.example"] },
    { doc_id: "roadmap", title: "Roadmap", type: "plan", content: "…", metadata: { quarter: "Q1" } },
  ],
});

await docChain.bulkVersions({
  versions: done.documents.map((d) => ({ slug: d, base_n: d.n ?? 1, content: "Next." })),
});

await docChain.bulkAccess({
  documents: [{ slug: done.documents[0], readers: [committee], writers: ["cy@acme.example"] }],
});

await docChain.bulkDelete({ slugs: [done.documents[1]] });
```

**The same rules as one by one.** Each item runs exactly what a single request runs: the same checks, the same records, the same chain. A bulk request can do nothing its caller could not do one document at a time, and it says no in the same words.

**All or nothing, by default.** The whole request is one transaction. An item refused refuses the request, named by its place (`Item 2 (pricing): …`, with the status the single request would have answered), and nothing of it is kept.

- **Another writer at the same moment.** When someone else changes a document in the request first, the request answers `409` naming that item (`Item 2 (pricing): Another writer changed this at the same time; send the call again.`). Nothing of the request is kept, so sending it again is safe.
- **Any other failure.** Any step that fails part-way through answers `500`, and nothing of the request is kept. No part of a bulk request is ever half-written.
- **People are told once.** Notifications for the whole request go out once it is kept, one per person, never for a request that was refused.

**Bulk all the way down.** The caller's right to each document is decided once for the whole request, the graph is written in one transaction whatever the number of documents, the access log once, and search indexes the new versions in one pass after the commit. Five items and fifty cost the graph the same number of round trips. What each item still costs on its own is a small, fixed number of database statements, the same for item 2 as for item 1,000, and tested to stay that way.

**Sent again, it changes nothing.** `bulk_documents` names each document by your own `doc_id`, so the same item sent again is the same document, and each answer says what the item did:

| `outcome` | When |
|---|---|
| `created` | The document is new |
| `updated` | A new version, or a new title, visibility or audience |
| `unchanged` | It said exactly what the document already does: no version is written, and `n` is the head's |

So an import or a sync can send everything, every time, and only what changed is written.

In `bulk_access`, `readers` are added to each document's audience; `writers`, when given, replace its writers. Both are the owner's to change, as one by one.

### Keeping what holds, or trying first

Every bulk call takes two switches:

- **`keep_going`:** an item refused is left out on its own and named in the answer's `refused` (its place `i`, `name`, `status` and `detail`); every other item is kept. An item is everything it does: a document published, its writers set and its first version written are kept or left out together.
- **`dry_run`:** every item runs exactly as for real and the answer says what the call would do (`dry_run` is true), then nothing is kept: nothing reaches the graph, no watch hears of it, nobody is told. With `keep_going` too, the answer also names what would be refused; without it, a refusal is answered as it would be for real.

```python
from doc_chain.models import BulkMove, BulkMoves

preview = await doc_chain.bulk_documents(project_id, rows, keep_going=True, dry_run=True)
for refused in preview.refused:
    print(refused.i, refused.name, refused.status, refused.detail)

done = await doc_chain.bulk_documents(project_id, rows, keep_going=True)   # load what holds

await doc_chain.bulk_moves(BulkMoves(moves=[
    BulkMove(slug=d, to='closed', reason='Quarter closed') for d in done.documents
]))
```

```typescript
const preview = await docChain.bulkDocuments(projectId, rows, { keep_going: true, dry_run: true });
for (const refused of preview.refused ?? []) {
  console.log(refused.i, refused.name, refused.status, refused.detail);
}

const done = await docChain.bulkDocuments(projectId, rows, { keep_going: true }); // load what holds

await docChain.bulkMoves({
  moves: done.documents.map((d) => ({ slug: d, to: "closed", reason: "Quarter closed" })),
});
```

## Consistency

A write is **strong** unless asked otherwise: it is in DocChain's graph, and so decides every read, before its answer comes back.

A load can be **eventual**: the data is committed at once, and the graph follows a moment later. The answer comes back sooner, and the writes reach the graph together.

```python
bulk = doc_chain.with_consistency('eventual')          # the same client, its writes eventual
for page in pages:
    await bulk.chain.start(page)

found = await doc_chain.project_documents(project)     # waits until the load is in the graph
```

```typescript
const bulk = docChain.withConsistency("eventual");     // the same client, its writes eventual
for (const page of pages) {
  await bulk.chain.start(page);
}

const found = await docChain.projectDocuments(project); // waits until the load is in the graph
```

An eventual write's answer names its change, and the client keeps the newest it was given (`doc_chain.last_change`). The client's reads wait for it, so it always reads its own writes; they come back a few times while the graph catches up. Another client sees the load once the graph has it.

`DocChain(..., consistency='eventual')` makes every write of a client eventual; `reads_wait=False` lets its reads go without waiting.

Keep the default for what a person acts on next: an approval, a move to another state, a change of a type or a rule.
