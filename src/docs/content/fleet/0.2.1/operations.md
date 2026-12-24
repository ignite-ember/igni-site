You run Fleet from igni's portal, not from Fleet itself. This page is the day-to-day: where the controls are, how a VM is discarded or erased, what a lapsed licence refuses, how fast VMs wake in practice, and what is not finished.

## How it ties into igni server

You manage Fleet from igni's portal, not from Fleet itself. The pages are **Apps**, **VM profiles**, **Commands in VMs**, **VM credentials** and, for a super admin, **Cloud limits**. What each does is in [Administering your organisation](/docs/server/administering-your-organisation).

The defaults for the **Standard** profile, and the platform's caps, are igni server settings with the prefix `CLOUD_VM__`:

| Setting | Default |
|---|---|
| `CLOUD_VM__STANDARD_NORMAL_MEMORY_MIB` | `1024` |
| `CLOUD_VM__STANDARD_MEMORY_MIB` | `4096` — the most |
| `CLOUD_VM__STANDARD_VCPUS` | `1` |
| `CLOUD_VM__STANDARD_IDLE_BEFORE_PAUSE_S` | `10` |
| `CLOUD_VM__STANDARD_VOLUME_GIB` / `..._VOLUME_MAX_GIB` | `10` / `50` |
| `CLOUD_VM__CAP_MAX_MEMORY_MIB` | `8192` |
| `CLOUD_VM__CAP_MAX_VCPUS` | `4` |
| `CLOUD_VM__CAP_MAX_IDLE_BEFORE_PAUSE_S` | `3600` |
| `CLOUD_VM__CAP_MAX_VOLUME_GIB` | `200` |
| `CLOUD_VM__CAP_MAX_ERASE_AFTER_IDLE_DAYS` | none — the longest an app's VM may go unwoken before it is erased |

A VM is provisioned for each active producer from igni server's producer feed, so nobody waits for a first boot. It is woken by:

- a connection to the gateway (`GET /v1/connect`, a WebSocket);
- a command, through **Commands in VMs** or `POST /v1/vm/commands` on igni server;
- an event a service sends to the producer. See [Building extensions](/docs/core/building-extensions);
- a task the agent scheduled for itself.

Removing a person from the organisation closes their connection, suspends their VM, and keeps it for the organisation's retention period before erasing it.

## What Fleet reports to igni server

The gateway reports to igni server over its platform link, for the portal; each is a report only and changes nothing Fleet enforces. An igni server without a route answers 404: the gateway logs a warning and carries on, and keeps the awake-time buckets, layer-build reports and killed VMs it could not send until igni server takes them.

| Report | Route | When | What |
|---|---|---|---|
| Awake time | `POST /v1/platform/awake-time` | each closed five-minute bucket, once | each organisation's awake VM-seconds, sampled every minute. A VM its node has paused counts as asleep. Buckets are kept up to 40 days until igni server takes them. |
| Fleet's band count | `PUT /v1/platform/licence/seats` | every 10 minutes | the people Fleet counts against its licence band, the band, and whether it is over it |
| Live view | `PUT /v1/platform/cloud-live` | every 5 s | the limits in force and the wakes waiting for room (why, their position, since when; igni server lists them under Cloud workspaces › Usage, "Waiting for room"), the VMs that are not asleep (`working`, `idle`, `waking`) and the paused ones (`paused`), each with its CPU, memory and limit, its disk and network traffic in bytes a second, since when it is awake, and how much of each of its disks is used against its size (measured every 30 s), and every node's VMs, memory, CPUs, CPU in use and disk space |
| Layer builds | `PUT /v1/platform/layer-builds/{layer_id}` | once per finished build | a profile layer's `ready` or `failed` build: the files it dropped, its privileged paths, or the paths it needs approved (below) |
| Queue timeouts | `POST /v1/platform/orgs/{org}/producers/{kind}/{id}/queue-timeouts` | once per queue-capable connection that waited its organisation's longest wait for room | the class, the reason it waited (`org_limit`, `profile_limit`, `app_limit`, `memory`), how long and its last position; igni server records it in its audit trail. An igni server without the route answers 404: the report is dropped (`igni_gateway_queue_timeouts_total` counted it). |
| Killed VMs | `POST /v1/platform/orgs/{org}/producers/{kind}/{id}/vm-events` | once per VM lost without a suspend | why (`oom`, `agent_restart`, `agent_stop`, `node_restart`, `firecracker_exit`), when, and what its next start keeps: `snapshot` (a VM paused since its snapshot resumes from it, nothing lost) or `clean_boot` (its volume, so the workspace's files, kept; its memory and running processes lost). Kept up to 30 days until igni server takes it. |

A VM's disks in the live view: its **volume** (its workspace and writable layer: the used space and size its own filesystem reports, and the blocks the node's volume storage holds for it, which stay allocated after the guest frees them), its **memory** state on the node, and the read-only **image**, packages **layer** and warm **base** it shares with every VM booted from them, marked shared and never counted as its own. A guest image from before Fleet 0.1.16 does not report its volume's used space: the portal shows the allocated space instead. igni server shows them under Cloud workspaces › Usage, and the node agent exports the same figures over OpenTelemetry ([OpenTelemetry](/docs/fleet/opentelemetry)).

An igni server too old to know the `paused` state refuses the live view: the gateway sends it again without the paused VMs and leaves them out for an hour.

## Profile layers: a VM profile's packages

A VM profile with packages (apt, pip, npm) or a setup script runs over its **profile layer**: a read-only disk the gateway has built once, on the one trusted node you made the builder (`[layer_builder]`, see [Deployment](/docs/fleet/deployment#the-node-agent)), signed with your deployment's own layer key and copied to every node. A layer is built again over every new guest base, so a Fleet upgrade that brings a new base rebuilds every layer; one that keeps the guest image keeps every layer ([What a workspace keeps](#what-a-workspace-keeps-across-restarts-sleep-and-upgrades)).

- **A VM never starts without its layer.** A wake waits for it (`layers.wake_wait_s`, 20 s), then is refused `layer_not_ready`; a failed build refuses it at once, `layer_failed` with the build's reason.
- **Where the packages come from.** The Ubuntu snapshot the release pins, the day the guest base was built from: first Fleet's own copy of it on the builder, then Canonical's snapshot service for the packages the copy does not hold. `[layer_builder] apt_mirror` (and the pip and npm sources) name your own mirrors instead; an air-gapped builder uses `file://` mirrors and `offline = true`.
- **What a running VM's own apt reads.** Not the snapshot. A person's `apt-get` inside a VM reads the archive in the guest image's `sources.list`: in a published image the live Ubuntu archive (`archive.ubuntu.com`, and `security.ubuntu.com` for security updates), with apt's `Valid-Until` check on. `[layer_builder]` does not change it. If your VMs cannot reach Canonical's archive (an air-gapped site, or egress that allows only an internal mirror), set `[guest_apt] archive` to your mirror on every node: each VM booted after that reads it, with the published image, still checked against Ubuntu's archive key ([Configuration](/docs/fleet/configuration#the-guests-apt-archive)). The mirror serves all three pockets (`noble`, `noble-updates`, `noble-security`), and `check_valid_until = false` lets a frozen one serve after its `Release` files expire. Profile layers keep building from the sources above.
- **What a layer may add.** It mounts below the base and may only add. Startup files nothing in a VM reads (systemd units, init scripts, cron files, udev rules and the like, and the PAM files of cron and atd) are dropped by the build and listed. Files that change how every program loads or logs in (the loader's configuration, `/etc/profile*`, `/etc/environment*`, PAM, sudoers, CA certificates, apt configuration) are refused unless a super admin approved those exact paths on the profile in igni server (`privileged_paths`). A package that adds a system user or group (postgresql's `postgres` user) builds: the accounts are added, never changed, and never privileged. A layer may not add a command the base already has, so a profile may not bring its own `node` (apt's `nodejs`), `yq`, `uv`, `ruff` or `pytest`, nor an npm package whose command the base has; the build refuses it by name before installing anything. A profile's `npm` packages (`name`, `name@1.2.3`, `@scope/name@^1`) are installed by a build-only npm the base's own `node` runs, into `/usr/local/lib/node_modules` with their commands in `/usr/local/bin`; that npm stays on the builder. An air-gapped builder reads them, and that npm, from the npm cache `make_offline_mirror.sh` fills (`npm_cache`).
- **Seeing a build.** igni server shows the last build on the profile, and a refused build lists each path it needs approved with the package that owns it. On the gateway, `GET /v1/admin/layers` lists every layer with its state and reason, and `POST /v1/admin/layers/{id}/retry` builds a failed one again.
- **A failed build is built again.** A layer is built once per packages version, so a failure stays until something changes. A failure of the builder node's own (its disk full — apt's `You don't have enough free space` —, a timeout, out of memory, its network unreachable) is built again by the gateway after `[layers] retry_after_s` (300 s), doubling per attempt up to `retry_max_s` (6 h). A failure of the profile's (a package that does not exist, its setup script, a refused path) is built again when someone asks: **Rebuild** on the profile in igni server's portal, saving the profile, or the gateway's `POST /v1/admin/layers/{id}/retry`.

The [Docker page](/docs/fleet/docker) is how Docker in a workspace works: Docker is in the guest image, so a profile that runs a compose stack adds the stack and nothing else.

## What a workspace keeps across restarts, sleep and upgrades

A VM's disk is its **volume**: the person's or app's files in `/workspace`, and a **writable layer** over the system directories `/etc`, `/usr`, `/var`, `/opt`, `/root`, `/home` and `/srv`, where everything installed or written outside `/workspace` lands (`apt-get install`, `pip install`, files in `/root`). The read-only guest image and the profile layer sit under it. `/tmp` and `/run` are memory only.

| What happens | `/workspace` | The writable layer (`/root`, `/home`, data, installed packages) | Memory, running processes |
|---|---|---|---|
| Pause, suspend, restore, offload | kept | kept | kept |
| A restart: the VM stopped and started again, the node agent or the host restarted, a VM killed and started afresh | kept | kept | lost, unless the VM was paused since its last snapshot: then it resumes from it |
| A boot setting changed on the node (`[image] version`, `network.guest_dns`, `[guest_apt] archive`) | kept | kept | lost: the VM boots afresh at its next wake instead of resuming |
| A new **guest image** (a new `base_id`) | kept | **carried over**: every file the VM wrote, except the programs of packages installed with apt; the old layer kept whole | lost |
| The VM profile's **packages** changed (a new profile layer) | kept | **carried over**, as for a new guest image | lost |
| The VM erased or discarded | erased | erased, old layers too | erased |

**Carried over: what a new image or profile changes.** At the VM's next start after either changes, its writable layer is carried over to the new image. Nothing is deleted.

- **Every file the VM wrote is in place**: `/root`, `/home`, `/srv`, `/opt`, `/usr/local`, `/etc`, `/var`. That includes **database data**: a Postgres or MySQL data directory, SQLite files. Docker's data is not in this layer: its data root is the volume's own directory ([Docker](/docs/fleet/docker)), where an image or a profile change never touches it. A VM that ran Docker before Fleet 0.1.17, when the data root was in the writable layer, has it carried over like any other file.
- **Except what belongs to the package manager.** The files of packages installed with `apt` (their programs and libraries), and the package database itself, come from the new image. So **a package installed with apt in the VM must be installed again** after an image or profile change. Its configuration and its data were carried, so it picks up where it was. A database server installed with apt reads its data once the same major version is installed again (`apt-get install postgresql-16`). Servers in containers are unaffected: Docker is in the base image, and `docker start` brings back the same containers with the same volumes. Packages a VM needs every time belong in its profile, which installs them over every new image.
- **A configuration file of a package that the VM edited** (`/etc/ssh/sshd_config`, `/etc/login.defs`) stays the VM's. The new image's version is saved beside it as `<file>.igni-image`.
- **Users and groups the VM added** stay, so their files keep their owners. The new image's own system accounts are added.
- **The old layer is kept whole** in `/vol/generations/<n>` on the VM's volume, and it counts toward the volume's disk use. Nothing deletes it but a person (`rm -rf /vol/generations/<n>` in the VM) or the VM's erasure. It costs almost no space: the carried files share their data with it.
- **What was done** is in `/vol/kept-changes.txt` in the VM: what was carried, what was left to the image, and each configuration file and account handled. The VM's console log gets one line (`layer carried <old> -> <new>: ...`).

From Fleet 0.1.16 and older, a VM also kept the layer its last image change set aside in `/vol/upper.previous`. At the first start on the new image its files come back too, wherever the newer layer has nothing at that path. That brings back what that change took away, like a `/root/docker-disk.img`.

**When a Fleet upgrade brings a new guest image.** Only when something that goes into the image changed: Ubuntu's packages (the pinned snapshot), igni's version, the tools in the base, the guest's own files, the guest agent or the kernel. A release that changes only the gateway or the node agent ships the previous release's guest image unchanged, byte for byte, with the same `base_id`. Compare `base_id` in the new release's `base.json` with the one your nodes run:

- **The same `base_id`:** nothing in the VMs changes. Writable layers, profile layers and warm bases are all kept. Leave `[image] version` as it is: it is part of every snapshot's key, so changing it boots every suspended VM afresh (its memory lost, its disk kept) and builds the warm bases again.
- **A new `base_id`:** each VM carries its writable layer over at its next start (packages installed with apt are installed again afterwards), every profile layer is built again over the new image, and the warm bases are built again. Change `[image] version` with it (the `base_id` itself is a good value). The release's notes say so when it happens.

## Discarding and erasing

Erasing a VM means its memory state, snapshots, volume and keys: the node agent deletes them and destroys the VM's key in your key service, so no copy anywhere can be read again.

- **Discarding an app.** On the app's page in the portal, **Discard app** removes the app at once: its VM can never be woken again, its credential stops working, and its place under your licence is free straight away. The erasure runs in the background. You can ask for a fresh app with the same name, key and settings in the same step, and its new VM starts at once. A space goes the same way when its app deletes it.
- **Discarding a former member's VM.** A removed person's VM waits for your retention period. On the portal's **Erasures** page, **Discard now** erases it at once instead. A current member's VM is never discarded.
- **Erasing an app's VM after inactivity.** A VM profile can erase an app's or a space's VM that has not been woken for a number of days. The app stays, and its next wake starts from a clean VM, signs in again by itself and gets a new database login. A super admin can set the longest allowed. People's VMs are never erased this way.
- **Legal holds.** A hold on a former member, or on an app, stops these erasures. A held app can still be discarded: the app is gone and its place is free, but its data is kept until the hold is released.
- **Visible and audited.** The **Erasures** page shows each one as scheduled, held, erasing or erased. The discard and the finished erasure are both in your organisation's audit trail, with what was erased.

Fleet's licence covers as many app and space VMs at a time as it does people. At that number, the gateway refuses to start a new one with a reason the app can show; VMs that already exist keep working. Discarding an app frees its place before its erasure finishes.

## Backing up and restoring volumes

> **Status:** backing up is a procedure taken from the node agent's code, and restoring one VM is a command tested against the node agent and the gateway; neither is yet rehearsed on a production filer.

**What a VM keeps where.** Each life of a VM (an app's, a space's or a person's) is named on disk by a slug, a hash of the producer and its incarnation. On the shared network storage, `[storage] volumes_dir`, it has three files:

| File | What it is |
|---|---|
| `<slug>.img` | The volume: a sparse image, encrypted with dm-crypt (`aes-xts-plain64`) under the life's volume key. |
| `<slug>.key` | That volume key, **wrapped** by the key service (`keys.provider`: Vault/OpenBao Transit, Google Cloud KMS, AWS KMS or Azure Key Vault). The file names the service key that wrapped it, so it moves with the volume. |
| `<slug>.lock` | The lease that stops two nodes opening the volume at once, and the highest placement number it has seen. |

With `keys.provider = "file"` (tests and evaluation only) the volume key sits unwrapped in `[storage] keys_dir` instead. Everything else of a VM, such as its suspended memory, the state key that seals it, its metadata and journal, is on the node's own disk (`data_dir`) and in replicas and offloaded objects. It is not part of a volume backup.

**Backing up.**
- **Snapshot `volumes_dir` at the storage layer:** a filer or NFS snapshot, taken atomically across the directory. That copy is crash-consistent, like a VM that lost power, and the guest's filesystem recovers from it. A file-by-file copy of a running VM's `.img` is not consistent; copy one file by file only while that VM is not running.
- **Keep each `<slug>.img` with its `<slug>.key`.** An image without its wrapped key cannot be read. The `.lock` does not need restoring.
- **A backup is only as readable as the key service.** Each life's key is a separate key in Transit or the cloud KMS. Back up Vault/OpenBao as you would any key store, or rely on the cloud service's own durability: losing the key service loses every volume and every backup of it.
- **Erasure reaches backups.** Erasing a VM life deletes its key in the key service, so every copy of its wrapped key becomes unreadable from then on, backups included (`tests/integration/transit.py` copies a volume and its wrapped key aside, erases, and fails to unwrap or start from them). A backup never brings an erased VM back.

**Restoring one VM's volume (Fleet 0.2.0).**
- **A restored volume starts cold.** A VM that is suspended or replicated holds memory newer than the backup; resuming that memory over an older volume would corrupt the guest's filesystem. The restore drops that memory everywhere: on every node, in replicas and in the object store.
- **Put the copy beside the volumes, then ask the gateway.** Copy the backup's `<slug>.img` and `<slug>.key` into a directory inside `volumes_dir`, for example `volumes_dir/restore/2026-12-20/`, then call `POST /v1/admin/producers/{producer}/restore-volume` with `{"source": "restore/2026-12-20"}` on the gateway's admin listener. The slug is the one the backup's files are named by; `GET /v1/admin/producers/{producer}` shows the producer's life (`incarnation`).
- **What the gateway does.** It takes the producer's placement lease (no other gateway instance places the VM meanwhile, and the higher fence turns away any older placement at the volume), suspends the VM if it runs, and has the node it last ran on swap the copy in. That node checks that the key unwraps with the key service and that the image holds a filesystem; if not, it puts everything back and the restore is refused (`409 refused`) with nothing changed. Then the gateway forgets where the VM ran and every snapshot and replica of it, and every other node drops what it holds of its memory. The next wake boots the restored volume cold.
- **Nothing is deleted.** The replaced files stay beside the restored ones as `<slug>.img.before-restore-<stamp>` and `<slug>.key.before-restore-<stamp>` (UTC, to the second). Delete them yourself once the restored VM is right; until then they are your way back. The copy's directory is left empty.
- **Every node must take part.** A node without the capability `volume_restore` (older than 0.2.0) refuses the restore before anything changes; upgrade it first. A node that does not answer after the swap leaves the restore `502 partly`: the volume is restored and that node may still hold the old memory. Run the same call again once it answers; the swap is not repeated.
- **After a total storage loss,** stop every node agent before restoring `volumes_dir` itself, so nothing resumes over it.

## When the licence lapses

Only the gateway checks Fleet's licence, before it starts or resumes any VM. See [Licensing and evaluations](/docs/server/licensing-and-evaluations) for the states.

- **Read-only** refuses anything that starts, resumes or provisions a VM: connections, sign-in, commands, events, timed wakes and moves. Health, metrics, node registration, the admin API, suspending, erasures and exports keep working. Events and commands wait at igni server; nothing is lost.
- A refused HTTP request gets `403`. A refused WebSocket is closed with code `1008`.
- The gateway exports `igni_gateway_licence_state{state}` and counts refusals in `igni_gateway_wakes_refused_total{why="licence"}`.

## When an organisation's awake time runs out

From Fleet 0.2.0, the organisation's monthly quota of awake VM time (`awake_vm_seconds_per_month`, set on the portal) is enforced where a VM would start or resume:

- **Nothing asleep starts or resumes** for an organisation igni server lists as over its quota: connections, sign-in, commands, events and timed wakes are refused with the token `awake_quota` (HTTP `403`, WebSocket close `1008`) and igni server's sentence for the person. Events and commands wait at igni server.
- **What is awake keeps working.** A VM running or paused in place is woken as before, and nothing is stopped. The gateway's own background work (provisioning) is not refused.
- **It lifts by itself** when igni server stops listing the organisation (an admin raised the quota) or at the start of the next month.
- **Each gateway instance reads the list every minute** (`GET /v1/platform/awake-quota`). A list older than 15 minutes, because igni server could not be reached, is not enforced: the quota controls cost, and a gateway that cannot hear igni server lets work run. An igni server without the route does not enforce it.
- The gateway counts refusals in `igni_gateway_wakes_refused_total{why="awake_quota"}` and exports `igni_gateway_awake_quota_orgs_over`.

A node agent resumes a VM for the agent's own scheduled tasks without asking the gateway. From Fleet 0.2.1 it holds those wakes back too while the organisation is over its quota, and makes them once that lifts. It does not yet refuse them in a licence's read-only state.

## Measured wake times

Measured with the real igni image doing real work through the gateway, on one bare-metal server (Google Cloud c3-highcpu-192-metal) with every producer's volume on Filestore, first answer at the client, one wake at a time (November 2026):

| Starting from | 100 agents, p50 | p95 | 200 agents, p50 | p95 | 300 agents, p50 | p95 |
|---|---|---|---|---|---|---|
| Paused, back within 10 minutes | 31 ms | 41 ms | 33 ms | 620 ms | 27 ms | 158 ms |
| Paused for over 15 minutes | 40 ms | 224 ms | 37 ms | 83 ms | 36 ms | 79 ms |
| Suspended snapshot | 148 ms | 287 ms | 142 ms | 291 ms | – | – |
| Cold | 135 ms | 285 ms | 141 ms | 912 ms | – | – |

- **After a long idle** igni renews its own credential with igni server. It does so after the first answer, so the wake costs only a few milliseconds more.
- **The slow tail** (p95) is a few wakes held up in the gateway's start step, while the VM itself unpaused in 3–5 ms. It is being investigated.
- **300 agents:** snapshot and cold were measured with fewer wakes and no model turn after each, so they are left out. 400 agents were not measured in this run.
- **Earlier runs:** an earlier run on the same server had 29 ms paused at 50 agents. 398 paused agents used 79 GiB of the server's 503 GiB.

The raw results, and earlier measurements with a smaller test guest and on bare metal, are in `RESULTS.md` in the Fleet repository. Measure on your own hardware before you size a cluster.

## What is not finished

- **The node agent still needs a real KVM host.** Its [manifest](/docs/fleet/deployment) is a systemd unit on bare metal or a nested-virtualisation host, not a generic container or Kubernetes workload — one per host.
- **The gateway image is one you build.** Fleet ships signed binaries, not a runnable container, so the Helm chart and Compose file point at a gateway image you build once from the release's signed binary with `deploy/gateway/Dockerfile.release` (or from a source checkout with `deploy/gateway/Dockerfile`) and push to your own registry.
- **Clients connect.** The SDK's [`igni-client`](/docs/core/sdks) discovers a person's cloud igni from igni server (`Fleet.from_server`) and connects to the gateway, and the desktop app's **Local/Cloud switch** runs its pages against that cloud igni instead of the local backend. Fleet's VMs are also reached through the gateway's API, and by services and commands.
- **A node registers itself with the gateway**, over mutual TLS once its client certificate is issued, but **not as a platform client with igni server**: an operator approves that once on the portal's **Services** page.
- **The awake-time quota fails open.** From Fleet 0.2.1 a node holds igni's own scheduled wakes to the quota too: the gateway hands it the list of organisations over theirs with every heartbeat answer, a wake it refuses is kept and made once the refusal lifts, and an agent that has just started waits up to 60 seconds for the first answer. A list older than 15 minutes (igni server or the gateway unreachable) refuses nothing.
- **A former member's export holds only their database rows**, not the files on their VM's volume.
- **Discarding and erasing** have run on a real host at the node level — nested KVM, real Firecracker VMs, an erasure interrupted by a crash at every point, with a stand-in object store — but not yet end to end from the portal through the gateway on a production host.
- **Building the guest kernel and image fetches packages** from the internet, so it is not yet an offline build.
- **A valid licence is required outside development.** Ignite Ember's Ed25519 release key (`ie-2026`) is built into the Fleet gateway, which verifies the licence against it offline; without a valid licence Fleet starts no VM except in development (`[licence] trust_test_key = true`). See [Licensing and evaluations](/docs/server/licensing-and-evaluations).

## Alerts for capacity

igni server ships Prometheus rules for these series in its `igni-otel.fleet` group (its `docs/observability.md` §6 has the runbooks): nodes refusing starts and the cloud out of room (`igni_gateway_node_busy_total` with `igni_gateway_waiters{reason="memory"}`), long waits for memory (`igni_gateway_queue_wait_ms{reason="memory"}`), queue timeouts (`igni_gateway_queue_timeouts_total`), wakes turned away (`igni_gateway_busy_replies_total`), and the node agents' memory pressure, reserve and balloon series. A wait behind an organisation's own limit is its own choice and is not paged; the portal shows it.

## Where to go next

- **[How a VM sleeps and wakes](/docs/fleet/how-vms-sleep-and-wake)** — the pause/suspend/restore states behind these wake times.
- **[Gateway reference](/docs/fleet/gateway-reference)** — the licence clock, the full HTTP API and every metric named above.
- **[OpenTelemetry: Fleet in your own Grafana](/docs/fleet/opentelemetry)** — every wake, VM and node in your own collector.
- **[Administering your organisation](/docs/server/administering-your-organisation)** — the portal pages that drive all of this.
