PostgreSQL holds every document, and is the record. Each organisation's graph is a projection of it, used for access decided at read time, search, Cypher, lineage, relations and watches. The graph can be rebuilt from PostgreSQL at any time, so a graph server is never the only copy of anything. That is what makes scaling it simple: you add, move or remove graphs by rebuilding them.

## One server, many organisations

Each organisation's graph is a database: a server and a database name, set by a super admin on DocChain's site. With DozerDB or Neo4j Enterprise, many organisations share one server, each in its own database. Neo4j Community holds one database per server.

Organisations on one server keep their data apart, but share the server's load: its cores, heap and page cache. A small organisation's reads slow down while a large one beside it runs heavy queries. When an organisation is large or busy, give it a server of its own.

## Replicas

An organisation's graph can run on several databases, its **replicas**. Neo4j Community has no clustering, so DocChain does the routing itself:

- **Writes go to every replica.** A write the graph refuses as transient, such as two writes deadlocked on the same node, is tried again up to four times after a short random wait. A replica that still fails is marked `behind` and stops serving reads until it has caught up.
- **Reads go to any ready replica,** picked at random.
- **A new or lagging replica catches up on its own.** It starts taking writes, is rebuilt from PostgreSQL while the others keep serving, replays every change made meanwhile, and then starts serving reads.

| State | Takes writes | Serves reads |
|---|---|---|
| `building` | no | no |
| `joining` | yes | no |
| `ready` | yes | yes |
| `behind` | no, until it rejoins | no |

A super admin adds and removes replicas on DocChain's site, under Document storage › the organisation › Replicas. The last ready replica can't be removed. An organisation with no replicas keeps working on its one graph.

## Setting it up from code

An igni super admin can set each organisation's graph from code, instead of on DocChain's site. A deployment with an organisation per customer can then switch DocChain on for each new customer from a script. Any organisation that has approved DocChain can be named, not only the super admin's own.

```python
from doc_chain.models import GraphConnection, NewReplica

graph = await doc_chain.storage.set(customer_org, GraphConnection(
    uri='bolt://graph-1.internal:7687', username='neo4j', password=secret, database=f'org{number}',
))
print(graph.graph.configured)        # True: DocChain is on for that organisation

await doc_chain.storage.add_replica(customer_org, NewReplica(
    name='reads-1', uri='bolt://graph-2.internal:7687', username='neo4j', password=secret, database=f'org{number}',
))
```

```typescript
const graph = await docChain.storage.set(customerOrg, {
  uri: "bolt://graph-1.internal:7687", username: "neo4j", password: secret, database: `org${number}`,
});
console.log(graph.graph.configured);   // true: DocChain is on for that organisation

await docChain.storage.addReplica(customerOrg, {
  name: "reads-1", uri: "bolt://graph-2.internal:7687", username: "neo4j", password: secret, database: `org${number}`,
});
```

- **The graph is checked before it is kept.** DocChain connects and checks it is Neo4j 5 or later. One that does not answer is refused with the reason, and nothing changes.
- **The password never comes back.** It is kept encrypted, as on the site.
- **`remove`** switches DocChain off for the organisation and leaves the graph itself untouched. `replicas` lists the replicas and their states, and `remove_replica` stops using one.
- **Only an igni super admin.** An organisation admin or an app is refused, and an organisation that has not approved DocChain is not found.

## What runs out first

Measured on one organisation of 1,000,000 documents, on a 10-core machine with a 1.5 GB heap and a 1.5 GB page cache. These are a single machine's numbers; what to size from is which limit each read reaches first.

| Read | Throughput | Levels off at | Limited by |
|---|---|---|---|
| Open one document | over 1,000 a second, 7 ms at 8 readers at once | not reached | CPU, lightly |
| A list page of 100 | about 210 a second | 8 readers at once; past that only waiting grows | CPU |
| A query over everything a reader may see | about 2 a second | 4 at once | Heap: about 300 MB each at a million documents |

Light reads are limited by CPU and slow down gradually. Queries over the whole graph are limited by heap, so they are the ones to plan for. A dashboard that runs several queries in one request (`doc_chain.graph.cypher_many`) works out what its reader may see once for all of them.

At a million documents the part of the graph that reads touch is well under 1 GB, and no reads went to disk once it was warm. Disk speed matters only when the graphs on a server no longer fit in its memory.

## What a reader sees costs what they may see

A list or a count over everything a reader may see used to read every document in the graph and test each one. Two changes make it cost what that reader may see instead:

- **Looked up by id.** A node a query says is a document (`(d:Document)`, or a type's label) is looked up among the reader's documents by its id, never scanned for.
- **Kept ready.** For a reader who may see 2,000 documents or more, DocChain keeps that set in the graph and a query starts from it. Every graph write marks the graph as changing before it runs and again after it finishes, even if it fails, and a kept set is read only while nothing has been written since it was built. Otherwise it is built afresh, as before, and kept again in the background. It is never read stale; at worst a read is as slow as it was without it.

Measured at 1,000,000 documents on a cloud machine (8 vCPU, 32 GB, DozerDB), with carrying rules giving the reader 20,000–25,000 documents (medians):

| Read | Before | Looked up by id | Kept ready |
|---|---|---|---|
| A list page of 100 | 1,542–1,622 ms | 499–726 ms | 181–215 ms |
| Count what the reader may see | 1,511–1,595 ms | 456–645 ms | 155–185 ms |
| Count, nothing visible | 246 ms | 46 ms | |
| Open one document | 31–38 ms | 25–45 ms | |

A kept set takes 1.3–2 seconds to build at that size, in the background, once after each change. A reader who may see tens of thousands of documents still does best paging, or narrowing to a project or a type.

## Sizing a graph server

- **Page cache:** at least the sum of the graphs it holds, about 1.1 GB per million documents.
- **Heap:** about 1 GB, plus about 300 MB for each query over the whole graph you want to run at once, at a million documents.
- **Cores:** set how many light reads it serves; about 20 list pages a second per core at a million documents.

## Scaling up and down

- **Scale up** when CPU stays above about 70%, when light reads get slower, or when the heap is under pressure. First add replicas for the organisation causing it. If it keeps slowing others, move it to its own server.
- **Move an organisation** by pointing it at a new server: its graph is built there from PostgreSQL (a million documents took under two minutes), and nothing is lost.
- **Scale down** the same way: remove replicas once the load is gone, and put small organisations together on fewer servers.
