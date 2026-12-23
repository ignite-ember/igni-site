An idle VM does not sit holding a server's memory. Fleet puts it away in stages and brings it back on demand, so hundreds of agents can live on one host while only the working set is resident. This page is the state machine; what actually triggers a wake is in [Running Fleet](/docs/fleet/operations#how-it-ties-into-igni-server).

## How a VM sleeps and wakes

- **Paused.** After 10 seconds idle by default, a VM is paused in place. It keeps its memory and wakes fastest. A paused VM is asleep: it counts as no awake time, and the portal's live view lists it as `paused`.
- **Suspended.** After five minutes paused (the VM profile's `pause_max_s`; `0` sends an idle VM to disk at once), or earlier under memory pressure, its changed memory pages are written to disk and the VM is stopped. Under pressure, and before a node refuses a new VM, it sends paused VMs to disk the longest paused first, only as many as the room needs. Each VM stores only the pages that differ from a shared base snapshot, encrypted.
- **Restored.** A suspended VM is restored on demand, filling memory as the guest touches it and prefetching the pages it used last time.
- **Offloaded.** After 7 days suspended, its encrypted state can move to an S3-compatible store.

Memory is elastic. A VM runs with its normal memory and can grow up to its most while it needs more, if the node has room. These sizes come from the VM's **profile**, set in the portal. See [VM profiles](/docs/server/administering-your-organisation).

## What a sleeping VM costs the host

- **Paused:** the same memory as running. The VM's process keeps every page the guest touched and has not given back; before the pause the guest hands its free memory back, so that is about what it uses.
- **Being put away:** while a paused or suspending VM is snapshotted, the pages it changed since its last snapshot are briefly held in memory once more (as much as it changed, for the seconds until they are on disk). Size a host so this fits beside its VMs.
- **Suspended:** no memory of its own. Its state is on disk; while the host has room, its pages may stay in the page cache, which the host reclaims as it needs.
- **The node agent:** a small constant, whatever its VMs' size. Putting a VM to disk, restoring it, replicating or offloading it streams its memory through a few tens of MiB; the node agent never holds a VM's memory itself.

## Limits, priority and the queue

When more VMs want to run than the servers or your organisation's limits allow, the wake waits in a queue instead of failing. igni server stores the limits and the gateway enforces them, because only the gateway sees every wake: a connection, a sign-in, a command, an event and a timed wake. The settings are on the portal (Server › Models & limits › Server limits, an organisation's Cloud workspaces › Limits, an app's Cloud tab and a VM profile's page), and the gateway applies a change within one long-poll.

**What counts.** A limit counts the VMs **running at once**: awake and not paused, or starting right now. Paused, suspended and offloaded VMs do not count. Apps and their spaces count by default; an organisation can be set to count people's VMs too. Background work (provisioning, moves) never waits for a limit, and lowering a limit never stops a VM that already runs: the next wakes wait until the count is under it.

**The limits.** An organisation's limit is the smaller of the ceiling the server's administrator sets and the organisation's own; an app's limit counts the app and its spaces, and a VM profile's counts the VMs of that profile. A wake waits when any of them is reached, and for **memory** when no node has room.

**Who goes next.** The class comes first and is strict: live connections, then events, timed wakes, commands and background work. Within a class the higher priority goes first (1–9; an organisation's, or an app's within the range the server's administrator allows). Waiting raises a waiter one priority level every `aging_step_s` (60 s by default), so low priority always runs eventually: a priority-1 waiter is ahead of a fresh priority-9 one after nine steps. On a tie the organisation with the fewest VMs awake goes first, then the oldest.

**What a waiter is told.** Each waiter has a reason — `org_limit`, `profile_limit`, `app_limit` (the broadest blocking limit first), or `memory` — its position in that line (the order its line will be admitted in: a live connection ahead of an event of the same line, then priority with aging, then age), and an estimate of when its turn comes. The estimate is given only with enough history (at least five admissions from the same line in the last 15 minutes, spanning at least two minutes); otherwise only the position. Someone of higher priority who arrives later can still overtake, so it is an estimate. A wake that queues again within a minute of leaving (a client's retry, a job tried again) keeps its place.

**How long it waits.**

| Wake | Waits | Then |
|---|---|---|
| A client that offered `igni.queue.v1` | up to the organisation's longest wait (`max_wait_s`, 15 minutes by default, 1–60 minutes) | closed **1013** `queue_timeout: waited {m} minutes for room; try again later`; igni server records it in the audit trail |
| An older client | `hold_timeout_s` (20 s) | closed **1013** `busy, retry`, as before |
| `POST /v1/sign-in` | 20 s | 503 `busy` with `queue` |
| `POST /v1/commands` | 120 s, telling the caller its place in `{"queued": …}` lines | the command runs at the VM's next wake |
| Events, timed wakes, pulled commands | 120 s per try | tried again 20 s later, the try not counted: nothing is given up while it waits |

**The `queued` frame.** A client offers the WebSocket subprotocol `igni.queue.v1` beside `igni.v1` (the gateway still selects `igni.v1`). While its wake waits it receives text frames like this one, before igni's `welcome` and again during a reconnect, on every change of reason, position or estimate (at most once a second) and at least every `queued_frame_every_s`:

```json
{"type": "queued", "v": 1, "reason": "app_limit", "blocked_by": ["app_limit"],
 "position": 2, "limit": 2, "running": 2, "priority": 5,
 "since": "2026-12-07T10:00:00Z", "eta_s": null, "max_wait_s": 900, "detail": null}
```

A `memory` wait says "The servers have no room for a workspace of this size right now." and never names a node or its figures; the super administrator sees the node's own sentence on the portal. igni never sees these frames: they are the gateway's, not the conversation's. Every run of `queued` frames ends in a `welcome` or a close. A client treats a reason it does not know as "other".

**`GET /v1/me`** says `queued` while a wake waits (`running` comes first, then `queued`, then `waking`), with `vm.queue`: `{reason, position, eta_s, since}`.

## Where to go next

- **[Running Fleet](/docs/fleet/operations)** — what wakes a VM, measured wake times, and licensing.
- **[Node agent reference](/docs/fleet/node-agent-reference)** — the ensure-running lifecycle, the shared base snapshot and the working-set prefetch in detail.
- **[What a host needs, and configuring the binaries](/docs/fleet/configuration)** — the storage and encryption a suspend and restore rely on, and the `[queue]` settings.
- **[Gateway reference](/docs/fleet/gateway-reference#limits-priority-and-the-queue)** — the routes, the 503 body and the capacity document.
