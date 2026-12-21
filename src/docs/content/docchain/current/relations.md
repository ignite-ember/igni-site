A **relation** links one document to another with a type and an optional weight: a gateway `depends_on` the auth service, a control `mitigates` a risk, a team is `part_of` a department. Relations are declared with a version, are part of its hash, and follow the access rules every read follows.

## Declaring relations

A version declares its relations in the same append as its content:

```python
from doc_chain.models import AppendVersion, RelationDeclaration

await doc_chain.chain.append(gateway_slug, AppendVersion(
    content=text,
    base_n=3,
    relations=[
        RelationDeclaration(type='depends_on', target=auth_slug, weight=5, rationale='Calls it on every request'),
        RelationDeclaration(type='depends_on', target=billing_slug, weight=2),
    ],
))
```

```typescript
await docChain.chain.append(gatewaySlug, {
  content: text,
  base_n: 3,
  relations: [
    { type: "depends_on", target: authSlug, weight: 5, rationale: "Calls it on every request" },
    { type: "depends_on", target: billingSlug, weight: 2 },
  ],
});
```

- **Pinned to a version.** Each relation points at one version of a document the writer may open: `target_n`, or the target's head when left out. The target version's hash goes into the declaring version's hash.
- **Carried over.** A version that declares no relations keeps its predecessor's.
- **Weight.** Optional, and whatever a traversal should sum: a cost, a distance. Zero or more, up to 1,000,000,000, kept to six decimals. Never negative, because a cheapest route assumes no step makes it cheaper; keep a strength as a cost (1 − strength, say), or in metadata.
- **Out of date.** A relation is `stale` when its target has a version newer than the one it was declared against.

## A project's relation types

A project may declare the types its documents may use, each with a description, and whether it carries access. With none declared, any type is allowed.

```python
from doc_chain.models import RelationType, RelationVocabulary

await doc_chain.graph.set_relation_types(project_id, RelationVocabulary(types={
    'depends_on': RelationType(description='Needs the other to work'),
    'part_of': RelationType(description='A unit inside another', carries_access='read'),
}))
```

```typescript
await docChain.graph.setRelationTypes(projectId, {
  types: {
    depends_on: { description: "Needs the other to work" },
    part_of: { description: "A unit inside another", carries_access: "read" },
  },
});
```

Only the project's creator or an organisation admin sets them, in code or on DocChain's site.

**Carrying access.** A type with `carries_access` gives a document related by it the readers (`read`), or the readers and writers (`write`), of the document it points to, however long the chain of such relations, cycles included. Only confirmed relations of current versions carry, and only the people, apps, end users and groups named, never how widely a document is shared. See [Access](/docs/docchain/access#relations-that-carry-access).

## Proposed relations

A relation declared with `proposed=True`, by a model say, waits as a candidate. Whoever may write its document confirms or dismisses it with a reason; the judgement is recorded beside the version, outside its hash.

```python
from doc_chain.models import RelationDecision

await doc_chain.graph.decide_relation(relation_id, RelationDecision(state='confirmed', reason='Checked the call graph'))
```

```typescript
await docChain.graph.decideRelation(relationId, { state: "confirmed", reason: "Checked the call graph" });
```

## Reading relations

| Call | Answers |
|---|---|
| `doc_chain.graph.relations(slug, direction='out', depth=1, type=[…], include_candidates=False)` | A document's relations, `out`, `in` or `both`, up to 6 deep |
| `doc_chain.graph.path(from_=slug_a, to=slug_b)` | The chain with the fewest relations between two documents |
| `doc_chain.graph.project_relations(project_id)`, `doc_chain.graph.project_links(project_id)` | A project's relations, for drawing them |
| `doc_chain.graph.cypher` | Anything else, such as a route weighed by `weight` |

Both ends of every relation stay within what the reader may open: a relation into a document they can't open isn't shown to them.

## Routes in Cypher

The graph holds each document's current relations as `(:Document)-[:RELATES {type, weight, state, target_n}]->(:Document)`. Dismissed relations are left out, and `state` tells confirmed from proposed. The cheapest route is a traversal:

```cypher
MATCH p = (s:Document {slug: $from})-[:RELATES*1..6]->(t:Document {slug: $to})
WHERE all(r IN relationships(p) WHERE r.state = 'confirmed')
RETURN [n IN nodes(p) | n.name] AS route,
       reduce(cost = 0.0, r IN relationships(p) | cost + r.weight) AS cost
ORDER BY cost LIMIT 1
```

Every node on a variable-length path is filtered to what the caller may open, so a route never passes through a document they can't; when the cheapest route goes through one, they get the cheapest route they may see.

## Metadata

Beside relations, a version carries **metadata**: a note's details, such as a team or a due date. A project may declare its keys and each key's type (text, number, date as `YYYY-MM-DD`, boolean, or a list of text) with `doc_chain.set_metadata_schema`; with none declared, any key is allowed. A version that leaves metadata out keeps the document's current metadata. Listings and search filter with `meta=key:value`; in the graph each value is `(:Document)-[:HAS_META]->(:Meta {key, value})`. A typed document carries its [type's fields](/docs/docchain/document-types) instead.
