Fleet's gateway and node agent can send their traces and metrics to **your own** OpenTelemetry collector, so your Grafana (Tempo for traces, Mimir or Prometheus for metrics) shows every wake, every placement decision, every VM's CPU, memory, disk and network, and every node's capacity, as it happens. Nothing is sent unless you name a collector, and nothing is ever sent anywhere else — not to Ignite Ember, not to a vendor.

## What it is, and what it never does

- **Off unless you name a collector.** With no `[telemetry.otlp]` endpoint and no `OTEL_EXPORTER_OTLP_*ENDPOINT` variable, nothing is built: no exporter, no HTTP client, no background thread, and the spans in the code are switched off where they are declared. There is no default endpoint — not even `localhost`.
- **Only to the collector you configure.** Exports go to the URL you give, over OTLP/HTTP with protobuf (the collector's port 4318), through the same TLS stack the binaries use for everything else. No redirect is followed. The gateway's egress test runs the real binary with a collector configured and fails on any connection to anything that is not configured.
- **Never to Ignite Ember.** The build holds no telemetry or error-reporting SDK with a destination of its own: `crates/gateway/tests/no_phone_home.rs` fails on one in `Cargo.lock`, on any OpenTelemetry crate that is not on its list, and on an exporter built without your endpoint.
- **What a span or metric carries is written down where it is made.** Ids (node, producer, organisation, job, layer), counts, sizes, timings, outcomes and short error kinds (`busy`, `not_found`, `fenced`). Never: a token, a key, a header, a request's path or query (only the route template, `/v1/producers/{id}/suspend`), a command, prompt or file content, an error's message, a person's e-mail address. A producer id that should ever be an e-mail address is replaced by a digest (`person:sha256-…`). The log lines inside a span are not attached to it; logs stay where they are (stdout, JSON).

## Turning it on

Add a `[telemetry.otlp]` section to `/etc/igni/gateway.toml` and to each `/etc/igni/node-agent.toml`:

```toml
[telemetry.otlp]
endpoint = "http://otel-collector.internal:4318"   # /v1/traces and /v1/metrics are appended
environment = "production"                         # deployment.environment(.name)

# when the collector wants a credential (Grafana Cloud, a tenant header):
[telemetry.otlp.headers]
authorization = "Basic …"
x-scope-orgid = "fleet"
```

Or set the standard variables instead (in the systemd unit, the Helm values' `env`, the Compose file):

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector.internal:4318
OTEL_EXPORTER_OTLP_HEADERS=authorization=Basic%20…
```

With the gateway's Helm chart, set them under `extraEnv`, the credential from a Secret:

```yaml
extraEnv:
  - name: OTEL_EXPORTER_OTLP_ENDPOINT
    value: http://otel-collector.observability:4318
  - name: OTEL_RESOURCE_ATTRIBUTES
    value: deployment.environment=production
  - name: OTEL_EXPORTER_OTLP_HEADERS
    valueFrom:
      secretKeyRef: { name: otel-collector-auth, key: headers }   # "authorization=Basic%20…"
```

Then check it: `--check` ends its output with where telemetry goes, as a TOML comment, and masks every header value:

```text
[telemetry.otlp]
endpoint = "http://otel-collector.internal:4318"
environment = "production"

[telemetry.otlp.headers]
authorization = "***"
# telemetry: OTLP to the configured collector, traces http://otel-collector.internal:4318/v1/traces, metrics http://otel-collector.internal:4318/v1/metrics every 30 s, as service.name igni-gateway
```

Without a collector it says `# telemetry: off (no OpenTelemetry collector configured; nothing is built or sent)`. At start the same line is logged. A setting that cannot be honoured stops the start and `--check` with the reason, rather than sending somewhere else or nowhere: `grpc` as the protocol, compression, an exporter other than `otlp` or `none`, a URL that is not `http://` or `https://`, a URL with no host or with a `#fragment`, a URL with a user name or password in it (put credentials in `headers`), a client certificate without its key, a timeout of 0, a metrics interval under 1 s.

### Every setting

The file wins where it sets a value; the environment fills what it leaves unset.

| `[telemetry.otlp]` | Variable it falls back to | Default | What it does |
|---|---|---|---|
| `endpoint` | `OTEL_EXPORTER_OTLP_ENDPOINT` | none: off | The collector's base URL; `/v1/traces` and `/v1/metrics` are appended to its path. |
| `traces_endpoint` | `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | `<endpoint>/v1/traces` | The full URL for traces, used as it is. Set alone, it turns on traces only. |
| `metrics_endpoint` | `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` | `<endpoint>/v1/metrics` | The full URL for metrics, used as it is. Set alone, it turns on metrics only. |
| `protocol` | `OTEL_EXPORTER_OTLP_PROTOCOL` (and the per-signal ones) | `http/protobuf` | The only protocol spoken. `grpc` and `http/json` are refused. |
| `headers` | `OTEL_EXPORTER_OTLP_HEADERS` (`OTEL_EXPORTER_OTLP_TRACES_HEADERS`, `..._METRICS_HEADERS` replace it per signal) | none | Sent with every export. Per header name, the file's value wins. `--check` prints `***`. |
| `timeout_ms` | `OTEL_EXPORTER_OTLP_TIMEOUT` (ms) | 10000 | One export's time limit. |
| `ca_file` | `OTEL_EXPORTER_OTLP_CERTIFICATE` | the public roots | The CA bundle the collector's certificate is checked against, in place of the public roots. |
| `client_cert_file`, `client_key_file` | `OTEL_EXPORTER_OTLP_CLIENT_CERTIFICATE`, `OTEL_EXPORTER_OTLP_CLIENT_KEY` | none | A client certificate for a collector that asks for one (mutual TLS). Both or neither. |
| `traces` | `OTEL_TRACES_EXPORTER=none` turns them off | true | Export traces when there is an endpoint. |
| `metrics` | `OTEL_METRICS_EXPORTER=none` turns them off | true | Export metrics when there is an endpoint. |
| `metrics_interval_s` | `OTEL_METRIC_EXPORT_INTERVAL` (ms) | 30 | How often metrics are exported. At least 1 s. |
| `service_name` | `OTEL_SERVICE_NAME` | `igni-gateway`, `igni-node-agent` | `service.name`. |
| `environment` | `deployment.environment` in `OTEL_RESOURCE_ATTRIBUTES` | none | `deployment.environment.name` and `deployment.environment`. |

`OTEL_SDK_DISABLED=true` turns everything off whatever the file says. The SDK's own variables work as they do anywhere: `OTEL_TRACES_SAMPLER` and `OTEL_TRACES_SAMPLER_ARG` (default `parentbased_always_on`: a trace a caller started and sampled is kept whole), `OTEL_BSP_SCHEDULE_DELAY`, `OTEL_BSP_MAX_QUEUE_SIZE`, `OTEL_BSP_MAX_EXPORT_BATCH_SIZE`, `OTEL_BSP_EXPORT_TIMEOUT`, and `OTEL_RESOURCE_ATTRIBUTES` for attributes of your own (`k8s.cluster.name=…,region=…`). Proxy variables (`HTTPS_PROXY`, `NO_PROXY`) apply to the exports as to the binaries' other calls.

### Air-gapped sites

The endpoint is always one you typed: there is no default to fall back on, so on an air-gapped network nothing leaves unless you point it at a collector inside it. Fleet's host processes keep no list of "internal hosts" to check the endpoint against — every destination they reach (the database, igni server, the buckets, the key service) is one you configure, and the collector is one more — so a collector you name is trusted as those are, and only it is reached.

## Who is exporting: the resource

| Attribute | Gateway | Node agent |
|---|---|---|
| `service.name` | `igni-gateway` | `igni-node-agent` |
| `service.namespace` | `igni` | `igni` |
| `service.version` | the release (`0.1.17`) | the release |
| `service.instance.id` | the instance (`instance_id`, else host name + suffix) | the node's id: its client certificate's common name (as the gateway knows it), else the host name |
| `igni.node.id` | — | the node's id |
| `deployment.environment.name`, `deployment.environment` | `environment` | `environment` |

## Traces

A request to the gateway that carries a W3C `traceparent` continues that trace; one without starts its own. The gateway passes the trace on to the node agent on every call, and the node agent continues it again. So the request, the gateway's wake and the node's resume are **one trace**. The igni desktop app sends one for the person's connect action (the switch to Cloud, **Retry**, **Sign in**) on its `/v1/connect` upgrade, `/v1/me` and `/v1/sign-in` when the organisation collects the app's telemetry, so the click in the app and the gateway's work are one trace; a connection without one starts its trace at the gateway. On `/v1/connect` the connect span ends when the upgrade is answered; the relay's first wake and the pre-wake are its children, linked through the trace and not by holding the span, so a connection that lives for hours keeps no span open. A later wake in the same connection (igni's side ended and the gateway wakes it again behind the client) is a trace of its own, and the messages the app sends once connected carry their own `traceparent`. igni server does not call the gateway; the gateway calls igni server, and those calls carry no `traceparent`:

```text
caller ──▶ GET /v1/connect                             (gateway, http.server; ends with the upgrade)
                ├─ gateway.pre_wake                    only while the token check fetches keys: outcome
                │  └─ gateway.wake.node                the producer's own node, nothing placed
                └─ gateway.wake                        producer, org, class → node, how
                   ├─ gateway.wake.queue               only when it waited for room
                   └─ gateway.placement                candidates, outcome, node
                      └─ gateway.wake.node             one node asked
                         └─ POST /v1/producers/{id}/ensure-running   (node agent, http.server)
                            └─ vm.ensure_running       how: resumed, restored_from_base, cold_boot, …
                                                        igni.vm.phase_ms.restore, .netns, .guest_bound, …
```

Where the trace goes from there: the node agent is the last hop Fleet traces. The gateway relays a person's connection to the igni in their VM without changing a message (it only reads a few to answer them), so the `traceparent` the igni app puts on a message reaches igni there, and igni continues it with its own spans when the organisation's policy exports (below, [igni inside the VMs](#igni-inside-the-vms)). Those spans go from the VM straight to your collector, not through the gateway.

Work the gateway queues for itself (a provisioning, a move, an event delivery, a layer build) starts a trace of its own, `gateway.job`, when a worker takes it; the node agent's spans below it are children as above. Every span that fails has the status `error` and an `error.type`.

Either side may be older. A gateway from before sends the node agent no `traceparent`, and a node agent from before ignores one: each side's spans are then traces of their own, and nothing fails.

### Gateway spans

| Span | Attributes |
|---|---|
| `http.server`, named `<METHOD> <route>` (kind server) | `http.request.method`, `http.route` (the template, never the path), `http.response.status_code`, `igni.listener` (`public`, `nodes`, `admin`); `error.type` the status on a 5xx. `/healthz` and `/metrics` are not traced. |
| `gateway.wake` | `igni.producer.id`, `igni.org.id`, `igni.wake.class` (`live`, `event`, `timed`, `command`, `background`), `igni.node.id`, `igni.wake.how`, `igni.wake.moved`, `igni.wake.queued_ms`, `igni.wake.ensure_ms`; `error.type` `busy`, `failed`, `licence`, or the refusal (`inactive`, `group_local_only`, `layer_not_ready`, `layer_failed`, `token_expired`) |
| `gateway.pre_wake` | `igni.pre_wake.outcome` (`started`, `skipped`) — the resume a connection starts on its own node while its token is checked, only when igni server's keys must be fetched first |
| `gateway.wake.queue` | `igni.wake.class`, `igni.wake.expected_mib` — the time the wake waited its turn for room |
| `gateway.placement` | `igni.wake.expected_mib`, `igni.wake.queued`, `igni.placement.candidates` (nodes with room), `igni.placement.outcome` (`placed`, `no_room`, `again`, `failed`, `layer_not_ready`, `layer_failed`, `error`), `igni.node.id` |
| `gateway.wake.node` | `igni.node.id`, `igni.wake.placing`, `igni.wake.from_replica`, `igni.wake.attempt` (`done`, `place`, `retry`, `failed`, `replica_refused`, `layer_not_ready`, `layer_failed`) |
| `gateway.job`, named `job <kind>` | `igni.job.kind`, `igni.job.id`, `igni.job.class`, `igni.job.attempts`, `igni.producer.id`, `igni.org.id`, `igni.job.outcome` (`done`, `later`, `failed`) |

### Node agent spans

| Span | Attributes |
|---|---|
| `http.server`, named `<METHOD> <route>` | as the gateway's, `igni.listener` = `api` |
| `vm.ensure_running` | `igni.producer.id`, `igni.org.id`, `igni.vm.profile`, `igni.vm.vcpus`, `igni.vm.ceiling_mib`, `igni.vm.how` (`running`, `resumed`, `unpaused`, `restored_from_base`, `cold_boot`, …), and each phase it went through as `igni.vm.phase_ms.<phase>` (`restore`, `netns`, `spawn`, `guest_bound`, `post_restore`, `volume_grow`, …) |
| `vm.suspend` | `igni.producer.id`, `igni.vm.reason` (`idle`, `api` for the gateway's, `shutdown`), `igni.vm.force`, `igni.vm.record_bytes`, `igni.vm.phase_ms.<phase>` (`flush`, `snapshot`, `journal`, …) |
| `vm.pause`, `vm.unpause` | `igni.producer.id` |
| `vm.snapshot` | `igni.producer.id` — a paused VM's background snapshot |
| `vm.stop` | `igni.producer.id`, `igni.vm.fenced`, `igni.vm.stopped` — a VM stopped without saving (fenced, erased) |
| `vm.release`, `vm.offload`, `vm.commit_prepared` | `igni.producer.id` |
| `vm.restore_offloaded` | `igni.producer.id`, `igni.vm.lazy` |
| `vm.merge` | `igni.producer.id` — a suspend's record folded into the memory file, in the background |
| `vm.prepare` | `igni.producer.id`, `igni.vm.profile` — a rollout's re-provisioning |
| `vm.reset`, `vm.erase` | `igni.producer.id`, `igni.org.id` (and `igni.vm.reason` for a reset) |
| `vm.command` | `igni.producer.id`, `igni.command.source` — up to the command's start; the command and its output are never attributes |
| `layer.build` | `igni.layer.id`, `igni.layer.packages` (how many), `igni.layer.outcome` (`ready`, `failed`, `refused`) — from the gateway's request to the build's end |

## Metrics

Exported every `metrics_interval_s` with cumulative temporality. A collector that writes to Prometheus or Mimir turns dots into underscores: `igni.node.id` becomes the label `igni_node_id`, and `http.server.request.duration` (unit `s`) the series `http_server_request_duration_seconds`. The Fleet metric names below already are Prometheus names, so most arrive as they are; the collector's Prometheus exporter and remote write add a unit's suffix a name does not have yet, and a gauge in unit `1` gains `_ratio`: `igni_node_load1` arrives as `igni_node_load1_ratio`, `igni_node_vm_paused` as `igni_node_vm_paused_ratio`. The gateway's series have no unit, so their names never change.

### Gateway: the `/metrics` series, over OTLP too

Every series the gateway's `/metrics` shows is exported with the same name and the same labels (as attributes). Counters and gauges are exported as they stand at each export; histograms with the same bucket bounds (5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000 ms; `igni_gateway_queue_wait_ms`, a wait of minutes, 1000, 5000, 15000, 30000, 60000, 120000, 300000, 600000, 900000, 1800000, 3600000 ms). Each gateway instance exports its own; `service.instance.id` tells them apart. The node gauges (`node_*`) and the queue gauges are set by whichever instance ran the periodic tick that measures them.

| Metric | Kind | Labels | What it measures |
|---|---|---|---|
| `igni_gateway_wakes_total` | counter | `how`, `class` | Wakes that left the producer's VM running, by how the node did it (running, resumed, restored_from_base, cold_boot, ...) and priority class. |
| `igni_gateway_wake_failures_total` | counter | `class` | Wakes that failed (no node could start the VM, a database error). |
| `igni_gateway_wakes_refused_total` | counter | `why` | Wakes refused before any node was asked (inactive, removed, org, band, licence, layer_not_ready, layer_failed, group_local_only, awake_quota). |
| `igni_gateway_awake_quota_orgs_over` | gauge | — | Organisations igni server lists as over their awake-time quota, as last read. |
| `igni_gateway_wakes_unlisted_total` | counter | `outcome` | Wakes of a producer igni server's feed had not listed yet. |
| `igni_gateway_busy_replies_total` | counter | `class` | Wakes answered busy: no room within the deadline. |
| `igni_gateway_queued_total` | counter | `class` | Wakes that had to queue for room. |
| `igni_gateway_wake_ms` | histogram, ms | `how` | A wake's total time, lookups and waits included. |
| `igni_gateway_resume_ms` | histogram, ms | `how` | The node's ensure-running round trip of a wake. |
| `igni_gateway_resume_offloaded_ms` | histogram, ms | — | Wakes of a producer whose snapshot was in the object store. |
| `igni_gateway_node_start_failures_total` | counter | `node`, `code` | Nodes that failed to start a VM they were asked to. |
| `igni_gateway_node_unreachable_total` | counter | `node` | Calls to a node that did not answer. |
| `igni_gateway_node_busy_total` | counter | `node` | Nodes that answered busy (no memory for the VM). |
| `igni_gateway_fenced_total` | counter | `node` | Starts refused because another placement holds the volume. |
| `igni_gateway_replica_fallbacks_total` | counter | — | Moves that could not use the replica and started from the base. |
| `igni_gateway_replica_refused_total` | counter | `node` | Starts from a replica the node refused. |
| `igni_gateway_incarnation_blocked_total` | counter | — | Wakes held back while a former incarnation's state remains. |
| `igni_gateway_app_cap_refusals_total` | counter | — | App or space VMs refused by the licence's app cap. |
| `igni_gateway_timed_wakes_total` | counter | `how` | igni's timed wakes the gateway honoured, by how the VM came up. |
| `igni_gateway_pre_wake_total` | counter | `outcome` | Pre-wakes (a VM woken ahead of a person's connection), by outcome. |
| `igni_gateway_pre_wake_abandoned_total` | counter | — | Pre-wakes given up. |
| `igni_gateway_pre_wake_ms` | histogram, ms | `how` | A pre-wake's time, by how the VM came up. |
| `igni_gateway_connections` | gauge | — | Open client connections on this instance. |
| `igni_gateway_connect_ms` | histogram, ms | `how` | A connection's time to igni's first answer, by how its VM came up. |
| `igni_gateway_connect_phase_ms` | histogram, ms | `phase`, `pre_wake` | A connection's phases (wake, stream, handshake). |
| `igni_gateway_igni_handshake_ms` | histogram, ms | — | igni's host handshake over a new stream. |
| `igni_gateway_stream_open_ms` | histogram, ms | — | Opening a stream to a VM through its node. |
| `igni_gateway_reconnects_total` | counter | — | Clients that reconnected to a VM already running. |
| `igni_gateway_kicked_total` | counter | — | Connections closed by the gateway (a newer connection, a removal). |
| `igni_gateway_token_expired_total` | counter | — | Connections closed because the token expired. |
| `igni_gateway_reauths_total` | counter | `result` | Re-authentications of open connections, by result (`renewed`, `refused`, `halted`). |
| `igni_gateway_auth_refused_total` | counter | — | Requests whose bearer token was refused. |
| `igni_gateway_origin_refused_total` | counter | — | Browser requests from an origin not in public.allowed_origins. |
| `igni_gateway_vm_sign_ins_total` | counter | `state` | Sessions handed to a VM (vm_sign_in), by the credential's state. |
| `igni_gateway_scheduled_sign_ins_total` | counter | `state` | Scheduled tasks' sign-ins, by state. |
| `igni_gateway_page_requests_total` | counter | `status` | Extension page requests, by HTTP status. |
| `igni_gateway_page_ms` | histogram, ms | — | An extension page request's time. |
| `igni_gateway_page_mark_unsupported_total` | counter | — | Page hosts on a node that cannot mark them. |
| `igni_gateway_revocations_unsupported_total` | counter | — | Revocations a node could not apply. |
| `igni_gateway_events_delivered_total` | counter | — | igni server events delivered to a VM. |
| `igni_gateway_events_failed_total` | counter | — | Event deliveries that failed (retried). |
| `igni_gateway_events_given_up_total` | counter | — | Events given up after their retries. |
| `igni_gateway_events_not_handled_total` | counter | — | Events the VM's igni did not handle. |
| `igni_gateway_igni_wakes_listed` | gauge | — | Timed wakes igni server lists. |
| `igni_gateway_feed_rows_total` | counter | — | Rows read from igni server's producer feed. |
| `igni_gateway_jobs_total` | counter | `kind`, `outcome` | Background jobs run, by kind and outcome (done, later, failed). |
| `igni_gateway_queue_depth` | gauge | `kind`, `class` | Jobs waiting, by job kind and priority class. |
| `igni_gateway_waiters` | gauge | `class`, `reason` | Wakes waiting for room, by priority class and why (`org_limit`, `profile_limit`, `app_limit`, `memory`). |
| `igni_gateway_queue_wait_ms` | histogram, ms (to an hour) | `class`, `reason` | How long a wake waited in the queue, observed when it leaves (placed, timed out or gone), by class and its last reason. |
| `igni_gateway_queue_admitted_total` | counter | `class`, `reason` | Wakes placed after waiting in the queue, by class and their last reason. |
| `igni_gateway_queue_timeouts_total` | counter | `class`, `reason` | Queue-capable live connections closed `queue_timeout` after their organisation's longest wait. |
| `igni_gateway_limit_waits_total` | counter | `scope` | Wakes that queued for a running limit, by the blocking scope (`org`, `profile`, `app`). |
| `igni_gateway_queue_job_deferrals_total` | counter | `class` | Jobs (events, timed wakes, commands) set to later while their wake waited in the queue. |
| `igni_gateway_queued_connections` | gauge | — | Queue-capable connections this instance holds waiting for room. |
| `igni_gateway_capacity_fetches_total` | counter | `outcome` | igni server's running limits fetched, by outcome (`changed`, `unchanged`, `not_found`, `unsupported`, `failed`). |
| `igni_gateway_capacity_source` | gauge | `source` | Where the running limits in force come from: 1 on `server` or `config`. |
| `igni_gateway_capacity_doc_age_s` | gauge | — | Seconds since igni server last confirmed the running limits in force. |
| `igni_gateway_background_in_flight` | gauge | `budget`, `node` | Background work running on each node, by budget. |
| `igni_gateway_background_waits_total` | counter | `budget`, `node` | Background work that waited for its node's budget. |
| `igni_gateway_node_background_busy_total` | counter | `node`, `work` | Nodes that said busy to background work. |
| `igni_gateway_db_deadlock_retries` | gauge | — | Database transactions retried after a deadlock, since start. |
| `igni_gateway_provisioned_total` | counter | `reason`, `how` | Producers provisioned (a VM created and suspended ready). |
| `igni_gateway_provision_ms` | histogram, ms | `how` | A provisioning's time, by how the VM came up (prepared for a rollout, or created). |
| `igni_gateway_moves_total` | counter | `why`, `how` | Producers moved to another node. |
| `igni_gateway_move_release_failures_total` | counter | — | Moves whose old node did not release the producer. |
| `igni_gateway_halts_total` | counter | `why` | VMs halted (suspended because igni server stopped the producer). |
| `igni_gateway_halt_suspend_ms` | histogram, ms | — | A halt's suspend time. |
| `igni_gateway_stopped_total` | counter | `kind` | Producers stopped, by kind (person, app, space). |
| `igni_gateway_rollout_batch` | gauge | — | Producers on an old image in the current rollout batch. |
| `igni_gateway_erasures_done_total` | counter | `kind` | Erasures completed, by producer kind. |
| `igni_gateway_erasures_reported_total` | counter | `known` | Erasures reported to igni server (known: whether igni server knew the producer). |
| `igni_gateway_erasure_failures_total` | counter | — | Erasure steps that failed (retried). |
| `igni_gateway_erasure_alerts_total` | counter | — | Erasures overdue long enough to alert. |
| `igni_gateway_erasures_overdue` | gauge | — | Erasures past their due time. |
| `igni_gateway_erasure_oldest_overdue_s` | gauge | — | How overdue the oldest erasure is. |
| `igni_gateway_idle_erasures_total` | counter | `kind` | Idle VMs erased (an organisation's idle policy), by producer kind. |
| `igni_gateway_idle_erasures_queued_total` | counter | — | Idle erasures queued. |
| `igni_gateway_idle_erasures_refused_total` | counter | — | Idle erasures refused. |
| `igni_gateway_volume_restores_total` | counter | — | Volumes restored in place from a backup copy (the admin API). |
| `igni_gateway_layers_queued_total` | counter | — | Profile layer builds queued. |
| `igni_gateway_layers_built_total` | counter | — | Profile layers built. |
| `igni_gateway_layers_failed_total` | counter | — | Profile layer builds that failed. |
| `igni_gateway_layers_retried_total` | counter | `why` | Failed profile layers built again by the gateway itself: node (a cause of the builder's, after a back-off) or requested (igni server asked). |
| `igni_gateway_layers_installed_total` | counter | — | Profile layers installed on a node. |
| `igni_gateway_layer_reports_total` | counter | `outcome` | Layer states reported to igni server. |
| `igni_gateway_vms_killed_total` | counter | `reason` | VMs a node lost without a suspend, as nodes reported them (oom, agent_restart, agent_stop, node_restart, firecracker_exit). |
| `igni_gateway_vm_event_reports_total` | counter | `outcome` | Killed VMs' events reported to igni server (taken, refused, failed). |
| `igni_gateway_node_state` | gauge | `node`, `state` | Each node's state (1 for the state it is in). |
| `igni_gateway_node_mem_total_mib` | gauge | `node` | Each node's memory. |
| `igni_gateway_node_mem_available_mib` | gauge | `node` | Each node's available memory. |
| `igni_gateway_node_ceilings_mib` | gauge | `node` | The sum of the memory ceilings of each node's VMs. |
| `igni_gateway_node_host_rss_mib` | gauge | `node` | The memory each node's VMs hold on the host. |
| `igni_gateway_node_running_vms` | gauge | `node` | VMs running on each node. |
| `igni_gateway_node_deaths_total` | counter | — | Nodes declared dead. |
| `igni_gateway_autoscale_desired_nodes` | gauge | — | Nodes the autoscaler wants. |
| `igni_gateway_autoscale_serving_nodes` | gauge | — | Nodes serving. |
| `igni_gateway_autoscale_signals_total` | counter | `kind` | Autoscaling webhook signals sent, by kind (scale_out, node_idle). |
| `igni_gateway_licence_state` | gauge | `state` | The licence's state (1 for the state it is in). |
| `igni_gateway_licence_band` | gauge | — | The licence's band (people). |
| `igni_gateway_licence_people` | gauge | — | People counted against the band. |
| `igni_gateway_licence_band_exceeded` | gauge | — | 1 while the deployment is over its band. |
| `igni_gateway_licence_clock_behind_seconds` | gauge | — | How far the clock is behind the latest time this deployment has seen. |

Both binaries also export `http.server.request.duration` (histogram, `s`; `http.request.method`, `http.route`, `http.response.status_code`, `igni.listener`) for every request but `/healthz` and `/metrics`.

### Node agent: every VM and the node

Every per-VM metric carries `igni.node.id`, `igni.producer.id`, `igni.org.id` and `igni.vm.profile`; every per-node one carries `igni.node.id`. They are read at each export from the same files the node's live use for igni server's portal is read from (the VM's cgroup, else its process; the host side of its network link, `igv<slot>`), without moving the portal's CPU interval. A VM's counters start again from zero when its process does (a resume is a new process): `rate()` and `increase()` handle that. A VM is exported while it is running or paused on the node; a suspended or offloaded VM has no per-VM series (it is counted in `igni_node_vms`). The same counters reach igni server's portal as rates, in bytes a second, in the live view the gateway sends every 5 s ([Running Fleet](/docs/fleet/operations#what-fleet-reports-to-igni-server)).

The disk space metrics (`igni_node_vm_disk_*_bytes`, `igni_node_disk_*_bytes`) are measured every 30 s, not at each export: disk space moves slowly, and a volume's used space is asked of its guest (`statvfs` of `/vol` in the guest agent), which a paused VM cannot answer (it keeps the last figure). A VM's disks: `volume` (its workspace and writable layer), `memory` (its own memory state on the node), and the read-only `image`, `layer` and `base` it shares with every VM booted from them (`igni.disk.shared="true"`). A guest agent before Fleet 0.1.16 reports no volume use: the volume then has its size and allocated bytes only. Nothing walks a guest's files.

| Metric | Kind | Unit | What it measures |
|---|---|---|---|
| `igni_node_vm_cpu_seconds_total` | counter | `s` | CPU time the VM used (every vCPU and the VMM's threads); rate() is the VM's CPU use, 1.0 one vCPU busy. |
| `igni_node_vm_memory_used_bytes` | gauge | `By` | Memory the VM uses on the host: its cgroup's memory.current, else its process's RSS (what the portal's usage view shows). |
| `igni_node_vm_memory_limit_bytes` | gauge | `By` | The VM's cgroup memory limit, where it has one. |
| `igni_node_vm_memory_ceiling_bytes` | gauge | `By` | The most memory the guest may have (its profile's ceiling, its boot size). |
| `igni_node_vm_memory_size_bytes` | gauge | `By` | What the guest has now: the ceiling less the balloon it holds. |
| `igni_node_vm_balloon_bytes` | gauge | `By` | The balloon the guest holds back. |
| `igni_node_vm_disk_read_bytes_total` | counter | `By` | Bytes the VM's process read from storage. |
| `igni_node_vm_disk_written_bytes_total` | counter | `By` | Bytes the VM's process wrote to storage. |
| `igni_node_vm_network_transmit_bytes_total` | counter | `By` | Bytes the VM sent over its network link. |
| `igni_node_vm_network_receive_bytes_total` | counter | `By` | Bytes the VM received over its network link. |
| `igni_node_vm_connections` | gauge | `{connection}` | Client connections relayed to the VM. |
| `igni_node_vm_paused` | gauge | `1` | 1 while the VM is paused in place (the paused tier), 0 while it runs. |
| `igni_node_vm_disk_used_bytes` | gauge | `By` | Space used on each of the VM's disks, by `igni.disk` (`volume`: the guest filesystem's used space; `memory`, `image`, `layer`, `base`: the blocks the node holds) and `igni.disk.shared` (`true` for one copy serving every VM booted from it: never add those up per VM). |
| `igni_node_vm_disk_size_bytes` | gauge | `By` | The size of each of the VM's disks, by `igni.disk` and `igni.disk.shared` (`volume`: the guest filesystem's size, else the image's). |
| `igni_node_vm_disk_allocated_bytes` | gauge | `By` | The blocks the node holds for each of the VM's disks, by `igni.disk` and `igni.disk.shared` (a volume's freed blocks stay allocated: the volume is encrypted and discards do not reach the image). |
| `igni_node_vms` | gauge | `{vm}` | The node's VMs by igni.vm.state: running, paused, suspended (snapshot on the node), offloaded (snapshot in the object store). |
| `igni_node_memory_total_bytes` | gauge | `By` | The host's memory. |
| `igni_node_memory_available_bytes` | gauge | `By` | The host's available memory (MemAvailable). |
| `igni_node_placement_free_bytes` | gauge | `By` | Memory the node offers new VMs and balloon grows: the smaller of total less what is committed and MemAvailable less the VMs' unbacked grants, after the host reserve. Negative when the node is over. |
| `igni_node_memory_committed_bytes` | gauge | `By` | Memory committed on the host: what VMs back, what they were granted and do not back yet, the host's other anonymous memory (the node agent's included), shmem and the kernel's unreclaimable part. |
| `igni_node_memory_granted_unbacked_bytes` | gauge | `By` | What the balloons granted running VMs (their normal size and any grow) that the VMs do not back yet: the guest may touch it without asking. |
| `igni_node_memory_reserve_bytes` | gauge | `By` | The host reserve (memory.host_reserve_mib): no placement and no balloon grow takes the node below it. |
| `igni_node_memory_pressure_some_ratio` | gauge | `1` | The host's memory pressure (/proc/pressure/memory some avg10): the share of the last 10 s some task stalled waiting for memory, 0 to 1. |
| `igni_node_memory_pressure_full_ratio` | gauge | `1` | The host's memory pressure (/proc/pressure/memory full avg10): the share of the last 10 s every task stalled waiting for memory, 0 to 1. |
| `igni_node_balloon_grows_refused_total` | counter | `{grow}` | Balloon grows refused because the host had no room above its reserve and low watermark (the guest waits; the paused tier and idle VMs make room). |
| `igni_node_balloon_grows_partial_total` | counter | `{grow}` | Balloon grows the host had only part of the room for: the guest got less than it asked. |
| `igni_node_balloon_oom_deflates_below_reserve_total` | counter | `{deflate}` | A guest's own balloon deflates (deflate_on_oom, its last resort before its OOM killer) that took the host below its reserve: the host cannot refuse them. |
| `igni_node_cpus` | gauge | `{cpu}` | The host's CPUs. |
| `igni_node_load1` | gauge | `1` | The host's one-minute load average. |
| `igni_node_cpu_seconds_total` | counter | `s` | The host's CPU time by igni.cpu.mode (user, system, idle, iowait, steal), every CPU summed. |
| `igni_node_disk_size_bytes` | gauge | `By` | The size of the node's filesystems, by `igni.disk`: `data` (the data directory: state, bases, layers) and `volumes` (the volume storage, when it is another filesystem). |
| `igni_node_disk_used_bytes` | gauge | `By` | Space used on the node's filesystems, by `igni.disk`. |
| `igni_node_disk_available_bytes` | gauge | `By` | Space still free to the node agent on its filesystems, by `igni.disk`. |
| `igni_node_events_total` | counter | `{event}` | The node agent's lifecycle counters by igni.event (idle_suspends, resumes_hot, resumes_cold, pauses, pressure_reclaims, ...), as GET /v1/status shows them. |
| `igni_node_vm_wake_seconds` | histogram | `s` | An ensure-running's time on the node, by igni.vm.how (running, resumed, unpaused, restored_from_base, cold_boot, or the error kind) and igni.vm.profile. |
| `igni_node_vm_suspend_seconds` | histogram | `s` | A suspend's time, by igni.vm.reason (idle, api, shutdown). |
| `igni_node_snapshot_record_bytes` | histogram | `By` | The size of a suspend's snapshot record (the memory it wrote), by igni.vm.reason. |
| `igni_node_layer_build_seconds` | histogram | `s` | A profile layer build's time, by igni.layer.outcome. |

### In Grafana

```promql
# each workspace's volume: used against its size
max by (igni_producer_id) (igni_node_vm_disk_used_bytes{igni_disk="volume"})
  / max by (igni_producer_id) (igni_node_vm_disk_size_bytes{igni_disk="volume"})
# what the VMs hold on a node, their own disks only
sum by (igni_node_id) (igni_node_vm_disk_allocated_bytes{igni_disk_shared="false"})
# a VM's CPU, 1.0 = one vCPU busy
sum by (igni_producer_id) (rate(igni_node_vm_cpu_seconds_total[5m]))
# the busiest VMs' network out, per node
topk(10, rate(igni_node_vm_network_transmit_bytes_total[5m]))
# memory held on each node vs. what it has
sum by (igni_node_id) (igni_node_vm_memory_used_bytes) / on (igni_node_id) igni_node_memory_total_bytes
# wake latency on the node, p95, by how
histogram_quantile(0.95, sum by (le, igni_vm_how) (rate(igni_node_vm_wake_seconds_bucket[10m])))
# the gateway's wake time, p99 (ms)
histogram_quantile(0.99, sum by (le) (rate(igni_gateway_wake_ms_bucket[10m])))
# VMs by state, fleet-wide
sum by (igni_vm_state) (igni_node_vms)
# host memory headroom per node: what is left above the reserve, and how often grows were refused
igni_node_placement_free_bytes / on (igni_node_id) igni_node_memory_total_bytes
increase(igni_node_balloon_grows_refused_total[15m])
```

In Tempo, `{ resource.service.name = "igni-node-agent" && name = "vm.ensure_running" && span.igni.vm.how = "cold_boot" }` finds the cold boots, and `{ name = "gateway.wake" && status = error }` the wakes that failed, with the trace of the request that asked for each.

## How much it sends

- **Metrics**: each running or paused VM is 12 series (the `igni_node_vm_*` gauges and counters), each node a few dozen (its VMs by state, memory, CPU time by mode, the lifecycle counters), and each histogram one set of buckets per `how`, `reason`, profile or outcome it has seen. A node with 100 VMs awake is about 1,250 series, whatever the export interval. The gateway's series do not grow with the number of VMs; the `node` label makes some of them one per node. Raise `metrics_interval_s` to send less often; the series stay the same.
- **Traces**: one trace per request to the gateway and per queued job, with a handful of spans each (a wake that places a VM is six: the two `http.server` spans, `gateway.wake`, `gateway.placement`, `gateway.wake.node` and `vm.ensure_running`). Every request but `/healthz` and `/metrics` is traced, each node's heartbeat to the gateway included (`POST /v1/nodes/heartbeat`, every `[gateway] heartbeat_s`, 5 s by default: a one-span trace each). To keep fewer, sample: `OTEL_TRACES_SAMPLER=parentbased_traceidratio` with `OTEL_TRACES_SAMPLER_ARG=0.1` keeps one trace in ten that the gateway starts and follows the caller's decision for a request that carries a `traceparent`, so a trace is kept or dropped whole.
- **Labels with ids**: `igni.producer.id` and `igni.org.id` are opaque ids. Fleet never names a person or an organisation; igni server's own metrics name organisations beside their ids (`igni.org.info`), which is how igni server's Grafana dashboards show names.

## A collector in front of Grafana

Any OTLP/HTTP receiver works: the OpenTelemetry Collector, Grafana Alloy, Grafana Cloud's OTLP endpoint. A minimal Collector that forwards to Tempo and Mimir:

```yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318
processors:
  batch: {}
exporters:
  otlp/tempo:
    endpoint: tempo.internal:4317
    tls: { insecure: true }
  prometheusremotewrite:
    endpoint: http://mimir.internal:9009/api/v1/push
    resource_to_telemetry_conversion: { enabled: true }   # service.instance.id etc. as labels too
service:
  pipelines:
    traces:  { receivers: [otlp], processors: [batch], exporters: [otlp/tempo] }
    metrics: { receivers: [otlp], processors: [batch], exporters: [prometheusremotewrite] }
```

igni server ships a collector configuration, Grafana dashboards (one of them for cloud workspaces and Fleet) and alert rules built for these names: [Grafana dashboards](/docs/server/grafana-dashboards) in igni server's documentation.

## igni inside the VMs

igni itself can export its own traces and metrics (sessions, model calls, tools) when an organisation's managed policy sets `telemetry.otlp` (igni's documentation, "Telemetry"). The guest image ships igni with its OpenTelemetry support installed (its `otel` extra; the base build fails without it), so the policy works in every VM. A VM reaches only what the node allows, so let the VMs reach the collector under `[[network.allow]]` in each node agent's file:

```toml
[[network.allow]]
name = "otel-collector"
cidr = "10.0.7.20"      # the collector's address (or its subnet)
ports = [4318]
```

The node agent applies it to every VM on its next start or resume. The gateway and node agent need no such rule: they are host processes.

## Where to go next

- **[What a host needs, and configuring the binaries](/docs/fleet/configuration)** — the rest of each file, and what `--check` prints.
- **[Gateway reference](/docs/fleet/gateway-reference#metrics)** — the `/metrics` endpoint these series also come from, and the egress guarantee.
- **[Node agent reference](/docs/fleet/node-agent-reference)** — VM isolation and egress, which `[[network.allow]]` is part of.
