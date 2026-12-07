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

## Where to go next

- **[Running Fleet](/docs/fleet/operations)** — what wakes a VM, measured wake times, and licensing.
- **[Node agent reference](/docs/fleet/node-agent-reference)** — the ensure-running lifecycle, the shared base snapshot and the working-set prefetch in detail.
- **[What a host needs, and configuring the binaries](/docs/fleet/configuration)** — the storage and encryption a suspend and restore rely on.
