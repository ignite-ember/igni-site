DocChain is a service of its own, deployed beside igni server on a hostname of its own (`https://docchain.example.com`), never a path on igni server. This page is the outline; [Running the documents service](/docs/server/running-the-documents-service) in the server's documentation has the deployment itself.

## What it needs

| | For | Without it |
|---|---|---|
| PostgreSQL | Everything DocChain keeps: documents, versions, comments, decisions, types, groups, watches and their events. A database per organisation beside the service's shared one | It does not start |
| Redis | Drafts and who is in a document's room, a database per organisation, derived from `REDIS_URL` | Drafts and live editing have nowhere to live |
| Neo4j | The organisation's graph: access decided at read time, search, Cypher, lineage, relations, watches | DocChain is off for that organisation |
| An embedder | Search by meaning | Documents publish, open and sync; search answers `available: false` |

The service refuses to start without igni server's address, its own public address, `IGNI_KEY_ENCRYPTION_KEY` and `POSTGRES_URL`. It listens on port 8100, serves its API under `/v1`, and `/health`, `/ready` and `/version` outside it.

## Turning it on for an organisation

1. The service registers with igni server when it starts; nothing secret is shared between the two.
2. A super admin of igni server sets where the organisation's graph is, on DocChain's own site (`/settings`, signed in through igni). Until then, DocChain is off for that organisation.
3. An organisation admin switches the DocChain extension on for the groups that should have it ([Administering your organisation](/docs/server/administering-your-organisation)).

## Settings that change behaviour

| Setting | Default | What it decides |
|---|---|---|
| `watch_webhook_networks` | `public` | Where a watch's webhook may point: the internet over `https`, the private network (for an air-gapped install), or both. See [Webhooks](/docs/docchain/webhooks#where-a-webhook-may-point) |
| `watch_webhook_give_up_hours` | `24` | How long a webhook may be refused before it is marked failing |
| `watch_retention_days` | `7` | The replay window until an organisation's admin sets its own |

## Workers

The service runs one process unless told otherwise, and one process works on one core. Set `WEB_CONCURRENCY` to the cores the service has, so its processes share the load; a bulk load then scales by sending its calls in parallel. Measured on a 4-core machine shared with the graph: one process loaded 18 documents a second, and four processes with four calls at a time loaded 29. Give the graph cores of its own too: indexing each new version for search takes about a quarter of a load's time there.

## Keeping it

Back up the PostgreSQL databases: they are the record. Each organisation's graph can be rebuilt from them, and a graph can have replicas that all hold the whole graph; a super admin adds them on DocChain's site.

The licence and what a read-only licence still allows are on the [overview](/docs/docchain/overview#licence).
