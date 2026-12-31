The gateway (`igni-gateway`) is the only thing producers — people and apps — connect to. It authenticates them, wakes and routes to their VM, delivers events and commands, provisions VMs, and enforces the licence. It keeps all of its state in PostgreSQL, so any number of instances run at once. This page is its reference; for how to deploy it see [Deployment](/docs/fleet/deployment), and for the host see [What a host needs](/docs/fleet/configuration).

## What it does

| | |
|---|---|
| Authentication | A person presents their igni session; an app presents its app token, which it gets from igni server with `client_credentials` + `private_key_jwt`. Tokens are RS256, `iss` = `aud` = igni's issuer, checked against igni server's JWKS (cached for its `max-age`, refetched on an unknown `kid`). Everything else is refused. The bearer is in `Authorization`, or for browsers the WebSocket subprotocol `igni.bearer.<token>` next to `igni.v1`. |
| The gateway's own identity | A **platform client** of igni server: `client_credentials` with a `private_key_jwt` assertion signed with its own key (ES256 or RS256), a ten-minute platform token cached until a minute before expiry. It is registered once (`POST /v1/clients`, `kind: platform`) and approved by a super admin, who compares the portal's key thumbprint with the one the gateway logs at start (`key_thumbprint`, RFC 7638, with `client_id`). |
| Wake and route | Finds the producer's node (or places it), ensures it is running there, holds the client while it resumes (the WebSocket is accepted at once; messages are buffered), then relays igni's host object model between the client's socket and igni's WebSocket inside the VM, reached through the node agent's vsock stream over mutual TLS. |
| Events, commands, timed wakes | Polls igni server for wakes; wakes VMs for events (pull, hand to igni, acknowledge what igni confirmed) and commands; mirrors every node's timed wakes and honours them on another node after a node loss. |
| Provisioning | New and changed producers are provisioned in the background, so a first request is a resume, not a cold boot. |
| Cluster | Node registry, heartbeats, failure detection, placement with affinity, drain, gradual rebalance, an autoscaling signal. |
| Observability | Prometheus metrics, JSON logs, an audit log of admin actions. |

## State: PostgreSQL only

Any number of gateway instances run at once against one PostgreSQL; none owns anything in memory.

| Table | Holds |
|---|---|
| `gw_producers` | each producer's node, **fencing number**, placement lease, awake flag, timed wake (`wake_at_ms`), replica generation, provisioning state. A gateway changes where a producer runs only while holding its lease; every acquisition bumps the fence, which is sent to the node. The fast path (the producer's node is serving) needs no lease and no write. |
| `gw_nodes` | one row per node: URL, state, capabilities, image, memory, ceilings, VMs, last heartbeat, its VMs' last CPU, memory, disk and network use (`live`) and the node's own CPU in use (`cpu_pct`) — one transaction per heartbeat. |
| `gw_jobs` | events, commands, timed wakes, provisioning, moves. Claimed with `FOR UPDATE SKIP LOCKED`, ordered by class, then the org with the fewest producers awake, then age; one per (kind, producer), with a backoff that survives re-listing. Workers claim nothing while a live client waits for room. |
| `gw_node_work` | places taken in nodes' background budgets (`erase`, `prestart`), under an advisory lock per node and budget, so a limit holds across every instance. |
| `gw_waiters` | wakes waiting for room, each with why it waits (`org_limit`, `profile_limit`, `app_limit`, `memory`) and its scopes; ranked by class, priority with aging and fairness; a waiter retries when its rank is below the free slots the nodes report. |
| `gw_capacity`, `gw_queue_admissions` | igni server's last good capacity document (or config mode), and the admissions from the queue of the last 15 minutes an ETA is estimated from. A wake's slot under the limits is claimed on its producer's row (`capacity_claim_until`, 90 s, extended while it places), with the place in line it keeps for a minute (`queue_since`). |
| `gw_ticks` | periodic work, each tick claimed by one instance per period. |
| `gw_layers` | each profile layer over each base: state, digest, builder, the build's result (dropped files, privileged paths, a refusal and the paths it needs), and whether igni server has taken its report. |
| `gw_awake_buckets`, `gw_awake_sampler` | each organisation's awake VM-seconds in five-minute buckets until igni server takes them, and when they were last sampled. |
| `gw_instances`, `gw_rate`, `gw_kv`, `gw_audit` | instance heartbeats (a dead instance's leases, claims and waiters are released), cluster-wide per-minute rate limits, cursors and settings, the admin audit. |

Routes and node rows are cached in each instance; a change is announced with `NOTIFY` and every instance drops what it cached. The channels are namespaced by the gateway's schema, so two gateways on two schemas of one database never act on each other's.

## Waking a producer

1. **Fast path.** The producer's node from the route cache; if it is active, ensure it is running there — `running` costs a round trip, a suspended VM resumes. **Never a producer that is not active:** every wake first reads the producer's row and refuses one the feed removed or deactivated, or one asked for under another organisation than its own; a live client is closed with 1008. That row is all a wake reads — the feed keeps the producer's VM profile on it, so no wake asks igni server anything.
2. **Placement**, under the producer's lease (a new producer; its node dead, draining, or full): candidates are the node holding its snapshot first, then active nodes with room by most free memory, preferring the producer's image. Before waking it elsewhere the old node, if it answers, is told to suspend and release its state and volume lease. One VM per producer, one node at a time; the node agent's volume lease, with fencing numbers, is the last word.
3. **Running limits.** Before the fast path, a wake of a producer its organisation counts claims a slot under the organisation's, its app's and its profile's limits, in one transaction under the organisation's lock; a limit reached queues it (below). Background work never waits for a limit.
4. **No room anywhere, or a limit reached:** the wake joins the queue by class — **live** → **event** → **timed** → **command** → **background** — and within a class by priority with aging, then the organisation with the fewest producers awake, then age. A waiter blocked by a limit has no rank until its scope has room. A live client's wait is bounded, then it is closed with **1013** (`queue_timeout` after its organisation's longest wait for a client that offered `igni.queue.v1`, `busy, retry` after `hold_timeout_s` otherwise; HTTP: 503 with `Retry-After`). Nothing at igni server is ever dropped: events and commands wait there until acknowledged. [How a VM sleeps and wakes](/docs/fleet/how-vms-sleep-and-wake#limits-priority-and-the-queue) has the rules.

## Connections

- The client's WebSocket is accepted as soon as its token checks out, then the producer is woken: the client sees a pause (its first message waits), not a disconnect. Messages it sends meanwhile are buffered (`public.max_buffered_messages`).
- igni's WebSocket is opened through the node agent's stream and frames are relayed unchanged, over a connection already open to the node, so there is no fresh TCP + mTLS handshake.
- If igni's side ends under a connected client (a drain, a node loss), the gateway wakes the producer again — on another node if need be — and reconnects behind the client. RPCs in flight are answered with an error; igni's new `welcome` reaches the client as on any reconnect.
- Reconnects are limited in a sliding window: at most `public.max_reconnects` (3) within `public.reconnect_window_s` (300 s); one more within the window closes the client 1011. Opening igni's WebSocket is given up after `nodes.stream_timeout_s` (15 s).
- A client that offers the subprotocol `igni.queue.v1` beside `igni.v1` (the gateway still selects `igni.v1`) is told its place while its wake waits: `queued` text frames before `welcome`, and again during a reconnect. At most `queue.max_queued_connections` such clients wait on one instance; one more is closed 1013 `busy, retry`.
- Pages are served only from the origins in `public.allowed_origins`; any other `Origin` is refused `403 origin_not_allowed` before the token is looked at, and a program that sends none (igni-client, the desktop's relay) is served. igni mobile, the phone app, is a page: list `capacitor://igni-mobile` (iOS) and `https://igni-mobile` (Android), as the example configuration and the chart do. With the list empty, the default, no page connects.
- Close codes: **1013** `queue_timeout: waited {m} minutes for room; try again later` (a queue-capable client after its organisation's longest wait) or `busy, retry`; **1008** refused (the reason starts with a stable token); **1011** anything else. A connection is closed 1008 `token_expired` once its token's `exp`, plus 30 s leeway, has passed, unless the client re-authenticated it first; otherwise the client dials again with a current token.
- Re-authentication: the upgrade's `101` carries `X-Igni-Gateway-Expires-In` (seconds until that close). Before then the client sends `{"type": "gateway_reauth", "id": "<id>", "token": "<fresh token>"}` on the open socket; the gateway answers it itself (igni never sees it) with an `rpc_response` of that id: `{"result": {"expires_in": n}}` when the token is valid now for the same producer, organisation and owner, the connection then open until that token's `exp` plus the leeway; `error` and `code` (`refused`, `unavailable`) otherwise, the old deadline standing. A producer the feed removed or deactivated is closed 1008 at once. A connection never outlives the last token igni server issued: a revoked app or key gets no fresh token and is closed at its last one's end. `igni-client` does this on its own a minute before the close.

## What igni server provides

The gateway reads **a feed of new and changed producers** with its platform token, rather than a per-producer call:

```
GET /v1/platform/producers?since=<cursor>&limit=500&wait=25
→ 200 {"producers": [{"org_id", "producer": {"kind": "person"|"app"|"space", "id"}, "incarnation", "owner",
                      "active": bool, "removed", "erase_at", "profile_version", "packages_version", "volume_gib",
                      "profile": {"profile_id", "profile_name", "memory_mib", "normal_memory_mib",
                                  "expected_memory_mib", "vcpus", "idle_before_pause_s", "pause_max_s",
                                  "packages", "setup_script", "privileged_paths", "volume_max_gib"} | null,
                      "changed_at"}],
       "cursor": "<opaque, pass back as since>"}
```

And **the running limits**, long-polled by one instance at a time and kept in `gw_capacity`:

```
GET /v1/platform/capacity?since=<revision>&wait=25
→ 200 {"schema": 1, "revision": "42",
       "server": {"max_running", "count_people", "priority", "max_wait_s", "aging_step_s"},
       "orgs": [{"org_id", "max_running", "count_people", "priority", "max_wait_s"}],
       "apps": [{"org_id", "app_id", "max_running", "priority"}],
       "profiles": [{"org_id", "profile_id", "max_running"}]}
→ 304 (nothing new within wait) · 404 (an older igni server: config mode)
```

Every value is effective (resolved and clamped by igni server); an organisation not listed takes `server`. A last good document never expires: an error, a timeout or a document of another `schema` keeps it, and `capacity_doc_age_s` shows its age. Every instance reloads it on `NOTIFY gw_capacity` and at least every 30 s, and the holder fetches it in full every 10 minutes. Against an igni server without the route (404) the gateway runs in config mode: no limits, priority 5 for every waiter, `[queue] max_wait_s`, `aging_step_s` and `org_max_awake` from its own configuration; it asks again every 5 minutes.

A row appears whenever a person joins, leaves, is deactivated or moves to a group with another profile; an app is registered, gets the cloud enabled or disabled, or is deleted; or a profile, its packages or the caps change the effective values. The feed is ordered by change, and a producer may appear again. The effective `profile` rides on the row, so the gateway wakes from it directly.

## What the gateway reports to igni server

Over the same platform link, for the portal, and never as a condition of a wake: each organisation's awake VM-seconds (`POST /v1/platform/awake-time`, five-minute buckets; a VM its node has paused is asleep), Fleet's count against its licence band (`PUT /v1/platform/licence/seats`, every 10 minutes), a live view of the VMs that are not asleep and of the paused ones, and of the nodes (`PUT /v1/platform/cloud-live`, every 5 s), and every finished profile layer build (`PUT /v1/platform/layer-builds/{layer_id}`). The live view carries `capabilities` (`capacity_limits`, `queue_v1`), the limits in force (`capacity`: `source`, `revision`, `fetched_at`) and the waiters (`waiting`, at most 5000, oldest first: who, why, position, limit and count, priority and level, since, ETA, and for memory the node's sentence and figures). A queue-capable client that waited its longest wait is reported once (`POST /v1/platform/orgs/{org}/producers/{kind}/{id}/queue-timeouts`, `{event_id, at, class, reason, waited_s, position}`; igni server writes it to its audit trail). [Running Fleet](/docs/fleet/operations#what-fleet-reports-to-igni-server) has what each carries.

## Profile layers

A producer whose profile has packages or a setup script runs over the layer `pkg-<packages_version>-<base>`. The first time the feed or a wake shows a packages version, the gateway records the layer, has a node with the `layer_builder` capability build it over its own base, and copies the signed file into every node with that base (`layers` capability) whose heartbeat does not list it; a node keeps it only when its sha256 matches the build. A wake whose layer is not ready waits up to `layers.wake_wait_s`, then is refused `layer_not_ready`; one failed over every base is refused `layer_failed` with the build's reason. An image rollout records and builds the layer again over the new base.

## API

| Listener | Method and path | Does |
|---|---|---|
| public | `GET /v1/connect[?sign_in=1][&pages=1]` (WebSocket) | igni's host object model; `pages=1`: a person's page host |
| public | `GET /v1/pages/{extension_id}/{path…}` | an extension's page file from the person's running igni (never wakes it) |
| public | `POST /v1/sign-in` | a person hands their session to their igni |
| public | `POST /v1/commands` | run a command, NDJSON output |
| public | `GET /v1/me` | who the token is, and its VM's `vm{state, signed_in, last_killed}` (never wakes it); `state` is `running`, `queued` (with `vm.queue`: `{reason, position, eta_s, since}`), `waking`, `asleep` or `none` |
| public | `GET /healthz` | |
| nodes (mTLS) | `POST /v1/nodes/register`, `/v1/nodes/heartbeat`, `/v1/nodes/suspended` | |
| admin (mTLS or loopback) | `GET`/`POST /v1/admin/nodes`, `DELETE /v1/admin/nodes/{id}`, `POST /v1/admin/nodes/{id}/drain`, `/undrain` | audited |
| admin | `GET /v1/admin/producers/{p}`, `POST …/move {to?}`, `POST …/provision {org}`, `POST …/volume-lost`, `POST …/restore-volume {source}` ([restoring a volume](/docs/fleet/operations#backing-up-and-restoring-volumes)) | audited |
| admin | `POST /v1/admin/rollout {image}`, `GET /v1/admin/audit`, `GET /v1/admin/queue`, `GET /metrics` | |
| admin | `GET /v1/admin/layers`, `POST /v1/admin/layers/{id}/retry` | every profile layer with its state, reason, digest, builder and the nodes that have it; build a failed one again |

## Limits, priority and the queue

A wake that waits for room answers, when it gives up, as follows.

- **503 `busy`** (`POST /v1/sign-in`, any HTTP wake): `{"error": "busy", "error_description": "no room for your igni right now, retry", "queue": {"reason", "position", "eta_s"}}`, `queue` only when the wake had queued; `Retry-After` is `clamp(eta_s, 5, 60)` with an ETA, else 5.
- **`POST /v1/commands`** sends `{"queued": {…the frame's fields without type and v…}}` lines while the VM's wake waits, then its final `done` line as before.
- **A job** (an event, a timed wake, a pulled command) whose wake waited out its 120 s is tried again 20 s later, the try not counted.

The node agent's 507 `insufficient_memory` carries its figures beside its sentence (`error.details`: `needs_mib`, `can_place_mib`, `bound`); the gateway keeps them on the waiter for the super administrator's view and never passes them to a client.

## Metrics

The main ones, all prefixed `igni_gateway_`: `wakes_total{how,class}`, `wake_ms{how}` and `resume_ms{how}` histograms, `connect_ms`, `queued_total{class}`, `waiters{class,reason}`, `queue_wait_ms{class,reason}` (buckets up to an hour), `queue_admitted_total{class,reason}`, `queue_timeouts_total{class,reason}`, `limit_waits_total{scope}`, `queue_job_deferrals_total{class}`, `queued_connections`, `capacity_fetches_total{outcome}`, `capacity_source{source}`, `capacity_doc_age_s`, `queue_depth{kind,class}`, `busy_replies_total{class}`, `node_mem_available_mib{node}`, `node_mem_total_mib`, `node_running_vms`, `node_ceilings_mib`, `node_host_rss_mib`, `node_state{node,state}`, `node_busy_total`, `node_unreachable_total`, `node_deaths_total`, `connections`, `reconnects_total`, `events_delivered_total`, `events_failed_total`, `provisioned_total{reason,how}`, `provision_ms`, `moves_total{why,how}`, `move_release_failures_total`, `timed_wakes_total`, `jobs_total{kind,outcome}`, `wakes_unlisted_total{outcome}`, `wakes_refused_total{why}` (`org`, `removed`, `group_local_only`, `inactive`, `licence`), `kicked_total`, `token_expired_total`, `reauths_total{result}`, `origin_refused_total`, `page_requests_total{status}`, `page_ms`, `autoscale_desired_nodes`, `autoscale_serving_nodes`, `autoscale_signals_total`, `auth_refused_total`, `background_in_flight{node,budget}`, `licence_state{state}`, `licence_clock_behind_seconds`, `licence_people`, `layers_queued_total`, `layers_built_total`, `layers_failed_total`, `layers_retried_total{why}`, `layers_installed_total`, `layer_reports_total{outcome}`, `vms_killed_total{reason}`, `vm_event_reports_total{outcome}`, `scheduled_sign_ins_total{state}`, `db_deadlock_retries`. `wakes_refused_total{why}` also counts `layer_not_ready`, `layer_failed` and `awake_quota`; `awake_quota_orgs_over` is how many organisations igni server lists as over their awake-time quota, and `volume_restores_total` counts volumes restored in place. Every family is listed, with its kind, labels and what it measures, in `FAMILIES` (`crates/gateway/src/metrics.rs`) and in [OpenTelemetry](/docs/fleet/opentelemetry#metrics): with `[telemetry.otlp]` set, the same series go to your own collector over OTLP too, beside traces of every request, wake and placement.

## Configuration

`/etc/igni/gateway.toml`; every field and default is in `crates/gateway/src/config.rs`. `igni-gateway --check` validates a file and reads the `[igni_server]` files a start needs (the `private_key_file`, parsed for its `alg`, and `ca_cert`) without connecting to anything, and prints the effective configuration (every default filled in, secrets masked); `--migrate` applies the schema. Required: `[public] listen`, `[nodes]`, `[database] url`, `[igni_server] url, client_id, private_key_file`.

`[licence] file` (default `/etc/igni/licence/licence.json`) is Fleet's licence, the same file igni server and every paid module read. Every wake asks it first: while the licence is read-only or absent no VM is started, resumed or provisioned, and events and commands wait at igni server; health, admin, halts, removals and exports carry on. A release trusts Ignite Ember's release keys and nothing else — the published test key and `[licence] trust_test_key` exist only in a build with the `test-licence-key` feature, which only the gateway's own tests enable, and a release build refuses a config that names the setting.

**The clock.** Winding the host's clock back does not wind the licence back. The gateway evaluates it at `max(now, latest time seen − 24 h, issued)`; the latest time seen is the deployment's one high-water mark, which igni server holds in its encrypted integrity file. The gateway reads it over the platform link at start and every 10 minutes, caches the last value, and never advances it. While the host's clock is more than a day behind that mark it logs a warning and `licence_clock_behind_seconds` says by how much.

## Egress

The gateway connects to what its configuration names and nothing else: its PostgreSQL (`[database]`), igni server (`[igni_server] url`), the node agents (`[nodes] static_nodes` and the URLs they register), the optional `[autoscale]` and `[compliance]` webhooks, and the OpenTelemetry collector `[telemetry.otlp]` names, if any. There is no update check, no telemetry to anyone else, and no hard-coded host. Two tests hold the line: a runtime test (`crates/gateway/tests/egress.rs`) runs the built binary with every endpoint on loopback, a collector included, and a preloaded recorder that fails the test on any connection to an address that is not a configured endpoint; and a source test (`no_phone_home.rs`) reads every workspace member's shipped source and `Cargo.lock` for a host literal not on the allow-list, a telemetry or error-reporting crate, an OpenTelemetry crate not on its list (a vendor's exporter), or an exporter built without the configured endpoint.

## Where to go next

- **[Node agent reference](/docs/fleet/node-agent-reference)** — the host side the gateway drives, and the contracts it relies on.
- **[Running Fleet](/docs/fleet/operations)** — the portal pages, the licence states and measured wake times.
- **[What a host needs, and configuring the binaries](/docs/fleet/configuration)** — the host, and the gateway config at a glance.
