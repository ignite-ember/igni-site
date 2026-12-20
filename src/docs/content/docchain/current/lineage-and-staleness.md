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

`GET /v1/docchain/stale` is your own queue, furthest behind first, scoped to documents you own. **Re-pinning is the only thing that clears it, and it is never automatic** — moving a pin forward because somebody edited the source would assert that a person had read the change when nobody had.

## Retrieving lineage

`GET /v1/docchain/shared/{slug}/lineage` returns both directions plus external citations:

```json
{
  "dependents": [
    {
      "doc_id": "d-234",
      "slug": "9abc123def456789...",
      "title": "Deployment plan",
      "n": 5,
      "state": "confirmed",
      "pinned_n": 3,
      "stale": true,
      "visible": true
    }
  ],
  "sources": [
    {
      "doc_id": "d-567",
      "slug": "7xyz890uvw123...",
      "title": "Network design",
      "n": 7,
      "state": "confirmed",
      "pinned_n": 7,
      "stale": false,
      "visible": true,
      "cited_passages": 2
    }
  ],
  "citations": [
    {
      "url": "https://example.com/rfc/8080",
      "kind": "external"
    }
  ],
  "hidden": 1
}
```

Dependents are not scoped to the version you asked about: the question before changing a document is "who do I break", and most dependents are pinned to an earlier version. Edges whose far end you cannot open are removed and counted in `hidden`, so the answer reads "built on 3 documents, 1 you cannot see" rather than quietly being shorter.

## Reconciliation

Because the edge kept `pinned_n` *and* the document has `head_n`, the service can diff the source from the pinned version to head and hand **that diff** to the person or agent to patch each stale dependent — rather than asking it to re-derive from scratch.

The archivist's `docchain_revise` tool proposes the reconciliation: `'base_n': 2, 'sources': {'d-567': {'pinned_n': 7, 'replacement': '<diff from v5 to v7>'}}`

Accepting it appends a new version and re-pins the edge to the new source head.

## Passage citations

Where a write cited passages from a source, the quote is stored beside the chunk id:

```json
{
  "cited_passages": [
    {"passage": "… text of the passage …", "chunk_id": "c-123"}
  ]
}
```

The citation stays checkable after the source has been rewritten. `cited_passages: 0` on an edge means nobody evidenced it.

## External citations

A document may cite external sources — URLs, PDFs, files. These are recorded but are not checked for staleness. They carry no version pinning; the content they linked to may have moved.
