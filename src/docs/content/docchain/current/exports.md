An **export** is everything you may see, written out a page at a time and consistent however long the reading takes: every page shows the documents as they were when the export started, whatever is written meanwhile. Use it to hand a report, an audit sample or a migration more rows than one query should return.

## Starting one

Name what to export: every document you may see in a project, those of one type, or the documents your own read-only query returns as `doc_id`, in the order it returns them.

```python
from doc_chain.models import ExportAsked

started = await doc_chain.graph.start_export(ExportAsked(project_id=register, type='risk'))
print(started.export_id, started.count, started.expires_at)

# or your own query, filtered to what you may see like any Cypher
started = await doc_chain.graph.start_export(ExportAsked(
    project_id=register,
    cypher='MATCH (r:Risk) WHERE r.f_impact >= $least RETURN r.doc_id AS doc_id ORDER BY r.f_impact DESC',
    parameters={'least': 4},
))
```

```typescript
let started = await docChain.graph.startExport({ project_id: register, type: "risk" });
console.log(started.export_id, started.count, started.expires_at);

// or your own query, filtered to what you may see like any Cypher
started = await docChain.graph.startExport({
  project_id: register,
  cypher: "MATCH (r:Risk) WHERE r.f_impact >= $least RETURN r.doc_id AS doc_id ORDER BY r.f_impact DESC",
  parameters: { least: 4 },
});
```

## Reading it

Read it a page at a time, up to 5,000 documents a page, passing each page's `next_after` to the next; it is `None` (`null`) after the last page. `content=True` adds each version's text.

```python
after = -1
while after is not None:
    page = await doc_chain.graph.read_export(started.export_id, after=after, limit=5000)
    for item in page.items:
        if item.removed:
            continue                      # deleted since the export started
        write_row(item.slug, item.n, item.values, item.chain_hash)
    after = page.next_after
```

```typescript
let after: number | null | undefined = -1;
while (after !== null && after !== undefined) {
  const page = await docChain.graph.readExport(started.export_id, { after, limit: 5000 });
  for (const item of page.items) {
    if (item.removed) continue; // deleted since the export started
    writeRow(item.slug, item.n, item.values, item.chain_hash);
  }
  after = page.next_after;
}
```

## Why it holds still

Versions never change, so an export needs to decide only two things, once, when it starts:

1. **Which documents:** what you may see then, through the same access check every query goes through.
2. **Which version of each:** its newest version then, pinned by number.

Every page reads those pinned versions, each with its `chain_hash`, so any row can be checked against the document's chain. A newer version written meanwhile isn't shown, a document made since isn't there, and a document deleted since is reported `removed`, never skipped, so the count always adds up.

## What to know

- **Access is decided when it starts.** Somebody who loses access halfway still reads what they could see then.
- **The title and slug are the document's now;** the values, text, author, `acting_for` and hash are the pinned version's.
- **Yours alone, for a day.** Only whoever started an export reads it; after a day it answers `410` and you start another.
- **At most 1,000,000 documents.** More answers `413`: narrow it. A query that doesn't return `doc_id` is refused (`422`).
- **A read.** A read-only licence allows it, and it counts nobody towards the licence's band.
