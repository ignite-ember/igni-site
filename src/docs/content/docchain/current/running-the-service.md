The documents service is a separate deployment from igni server. This page covers the essentials; full configuration is in [Running the documents service](/docs/server/running-the-documents-service).

## What it needs

The service requires:

- **PostgreSQL:** stores documents, versions, drafts, comments, decisions, watches per organisation. Each organisation has its own database.
- **Redis:** holds drafts and presence; sessions get their own database.
- **Neo4j** (optional): each organisation has its own graph. The service persists it; a super admin enters its address on the documents service's own site (`/settings` on its hostname, signed in through igni), not in this portal.
- **An embedder** (optional): `embedder_url` enables passage search.

## Configuration

The service runs with environment variables:

```bash
# Required
IGNI_SERVER_URL=https://igni.example.com
IGNI_SERVICE_URL=https://docchain.example.com
IGNI_KEY_ENCRYPTION_KEY=<32-byte key, base64>
POSTGRES_URL=postgresql://user:password@localhost/docchain

# Optional
REDIS_URL=redis://localhost:6379/0
EMBEDDER_URL=https://embedder.example.com
PORT=8100
```

## Enabling it

The service must register itself with igni server and be approved by an org admin:

1. The service registers itself on first start.
2. An org admin approves it on the portal's *Services* page.
3. The admin can then switch the DocChain extension on for each group.

See [Administering your organisation](/docs/server/administering-your-organisation).

## Graphs per organisation

Each organisation needs its own Neo4j instance for its graph, or a shared Neo4j with separate databases. A super admin configures this on the service's own site:

1. Sign in to `https://docchain.example.com/settings` with an igni account.
2. Enter the Neo4j URL and credentials.
3. The service uses that graph for the organisation.

Without a graph, search is unavailable but documents still work.

## Scaling and reliability

- **PostgreSQL backups:** regular backups are essential; each organisation's data is there.
- **Redis persistence:** watch events are kept only in Redis; persistence is recommended but not required (events older than the replay window are dropped).
- **Multiple instances:** the service is stateless and can run in multiple instances behind a load balancer.

See [Running the documents service](/docs/server/running-the-documents-service) for production deployment guidance.
