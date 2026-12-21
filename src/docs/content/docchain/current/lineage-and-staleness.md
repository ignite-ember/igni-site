**Lineage** records what documents a version was built on. An edge pins a **specific version** of another document, not just a name. This precision is what makes it possible to track staleness: when the source document moves past the pinned version, the dependent becomes stale.

## Lineage diagram

```igni-diagram
lineage
```

## Edges: candidate, confirmed and dismissed

An edge has a **state**:

- **Candidate:** comes from reads the agent made. Every search records the exact versions it returned, and the next write attaches whatever it did not explicitly cite — which keeps lineage cheap to maintain. Capture is always on.
- **Confirmed:** an edge becomes confirmed when the agent cites it explicitly in the write, or when you confirm it in the document view.
- **Dismissed:** a dismissal is kept so the same candidate is not re-proposed forever.

**Only confirmed edges drive staleness.** Candidates are visible in the lineage view and reviewable, but they do not raise alarms — a version skimmed once is not a dependency, and treating it as one makes the staleness signal worthless.

Candidates older than the retention window and never confirmed are pruned.

## Staleness

A **confirmed** edge goes stale when the source's head moves past the pin:

```cypher
MATCH (dep:Version)-[d:DERIVED_FROM]->(src:Version)<-[:HAS_VERSION]-(a:Document)
WHERE d.state = 'confirmed' AND dep.head AND d.pinned_n < a.head_n
RETURN dep.doc_id, a.doc_id AS source, d.pinned_n, a.head_n
ORDER BY a.head_n - d.pinned_n DESC
LIMIT 100
```

Candidates and dismissals never go stale.

`doc_chain.chain.stale()` is your own queue, furthest behind first, scoped to documents you own. **Re-pinning is the only thing that clears it, and it is never automatic** — moving a pin forward because somebody edited the source would assert that a person had read the change when nobody had.

## Retrieving lineage

`doc_chain.chain.lineage(slug)` answers both directions, plus outside citations:

```python
lineage = await doc_chain.chain.lineage(slug)            # n=… for an earlier version
for edge in lineage.sources:
    print(edge.source_title, edge.pinned_n, edge.source_head_n, edge.state, edge.is_stale)
for edge in lineage.dependents:
    print(edge.dependent_title, 'built on version', edge.pinned_n)
print(lineage.hidden, 'more you cannot see')
```

```typescript
const lineage = await docChain.chain.lineage(slug);     // { n: … } for an earlier version
for (const edge of lineage.sources ?? []) {
  console.log(edge.source_title, edge.pinned_n, edge.source_head_n, edge.state, edge.is_stale);
}
for (const edge of lineage.dependents ?? []) {
  console.log(edge.dependent_title, "built on version", edge.pinned_n);
}
console.log(lineage.hidden, "more you cannot see");
```

Dependents are not scoped to the version you asked about: the question before changing a document is "who do I break", and most dependents are pinned to an earlier version. Edges whose far end you cannot open are removed and counted in `hidden`, so the answer reads "built on 3 documents, 1 you cannot see" rather than quietly being shorter.

## Bringing a document up to date

Because the edge keeps `pinned_n` and the source has a newer head, the change between them is exactly what the dependent has not taken in. The archivist is handed that change to redraft the dependent, rather than starting from scratch. Only a person confirms it is current: re-pinning the edge to the source's new version (`doc_chain.chain.repin_source(edge, …)`) is what clears it from the queue, and nothing does it automatically.

```python
for row in (await doc_chain.chain.stale()).rows:            # your documents standing on something that moved, furthest behind first
    ...
tree = await doc_chain.chain.staleness(slug)             # the out-of-date tree a document is in
```

```typescript
for (const row of (await docChain.chain.stale()).rows ?? []) {   // your documents standing on something that moved, furthest behind first
  // …
}
const tree = await docChain.chain.staleness(slug);      // the out-of-date tree a document is in
```

## Passage citations

Where a write quoted passages of a source, the quote is kept beside the passage's id, so the citation stays checkable after the source is rewritten. An edge's `cited_passages` counts them; `0` means nobody evidenced it. `doc_chain.chain.passages` reads a version's passages, and `doc_chain.chain.source_evidence` what an edge rests on.

## External citations

A document may cite external sources — URLs, PDFs, files. These are recorded but are not checked for staleness. They carry no version pinning; the content they linked to may have moved.
