Fleet's gateway is an ordinary network service, but the node agent runs microVMs on a real KVM host and needs the host set up for it. This page is what a host must bring and the configuration each binary reads; [Deployment](/docs/fleet/deployment) is how you lay the binaries and manifests down.

## What a host needs

- **Linux on x86_64 with KVM.** Bare metal with local NVMe is recommended. Nested virtualisation works but makes the first request after a restore several times slower.
- **ext4 with encryption enabled** (`mkfs.ext4 -O encrypt`) for the node's `data_dir`. VM state is encrypted with fscrypt, which XFS does not have.
- **dm-crypt and loop devices** for the per-VM volumes, which are `aes-xts-plain64`.
- **cgroup v2** for the jailer, and **nftables** for VM networking.
- **No swap**, unless you set `storage.allow_swap`.
- **Shared storage** for volumes (`storage.volumes_dir`, for example NFS), so a VM can move between nodes. A node that cannot see a volume another node made refuses to start that VM rather than give it an empty volume.
- **A key service.** Vault or OpenBao, with the Transit engine (`keys.provider = "transit"`).
- **PostgreSQL** for the gateway.

Arm64 hosts are not supported yet.

## Configuration

Each binary reads one TOML file and checks it with `--check`:

```bash
igni-gateway    --config /etc/igni/gateway.toml    --check
igni-gateway    --config /etc/igni/gateway.toml    --migrate
igni-node-agent --config /etc/igni/node-agent.toml --check
```

The gateway needs at least:

| Section | Keys |
|---|---|
| `[public]` | `listen` — where clients connect |
| `[nodes]` | `listen`, plus TLS and client-certificate settings; nodes connect over mutual TLS |
| `[database]` | `url` |
| `[igni_server]` | `url`, `client_id`, `private_key_file` |
| `[licence]` | `file` (default `/etc/igni/licence/licence.json`) |

The node agent needs at least `data_dir`, `[firecracker] binary` and `jailer`, `[image] kernel`, `rootfs` and `version`, `[storage] volumes_dir` and `keys_dir`, `[network] egress_interface`, and `[api] unix_socket`. On an air-gapped network, also set `air_gapped = true` and list what VMs may reach under `[[network.allow]]`. If you run DocChain, list its address and port under `[[network.allow]]` on any network, unless it answers inside the igni API's range: igni in each VM records there each ask that waits on a person, and reads the decision back.

No ports have defaults; every listener is one you set. Inside each VM, igni listens on port 8765, and the guest agent on vsock port 1024.

The gateway and the node agent each register with igni server as a **platform** client and are approved by a super admin on the portal's **Services** page, the same way a service is.

## What `--check` prints

`--check` validates the file and prints the **effective configuration**: the file merged with every default, as TOML, then where OpenTelemetry goes (or that nothing does: [OpenTelemetry](/docs/fleet/opentelemetry)) as a comment, then (the node agent) what it found of the host's forward firewall and where each VM's Firecracker will run, as comments ([A firewall on the node host](#a-firewall-on-the-node-host), [Each VM in a cgroup of its own](#each-vm-in-a-cgroup-of-its-own)), followed by `ok` (the gateway: `<file>: ok`). Secrets are masked as `***`: a password in a URL (`postgres://gateway:***@db/gateway`), a webhook's path, any inline key, token or secret, and every `[telemetry.otlp] headers` value. An optional setting that is not set is left out. Run it after every upgrade to see what changed underneath your file.

## Sleep, memory and lifecycle settings on a node

The node agent's `[memory]` section sets how much of the host it keeps free; the paused tier and the balloon act on it:

| Setting | Default | What it does |
|---|---|---|
| `memory.low_watermark_mib` | 2048 | Below this much free memory the node is under **pressure**: it reclaims from running VMs (trim and free page hinting) up to `high_watermark_mib`, and sends paused VMs to disk (snapshot, then their Firecracker process is stopped and its memory freed), the longest paused first, until it is above this again. A new VM that does not fit sends paused VMs to disk the same way before it is refused. A VM sent to disk wakes from its snapshot on its next use. |
| `memory.high_watermark_mib` | 3072 | Where reclaim from running VMs stops. |
| `memory.host_reserve_mib` | the larger of 1024 and a tenth of the host's memory | Memory the host keeps for itself (the node agent, the kernel, page cache). No new VM and no balloon grow may take the node below it, by what VMs use and were granted nor by the kernel's `MemAvailable`. A VM that does not fit is refused (507) with the figures, and the gateway places it on another node or queues it. Read under its old name, `placement_reserve_mib`, too. |
| `memory.interval_ms` | 1000 | The memory tick: the balloon, reclaim and the paused tier. |
| `memory.reclaim_min_rss_mib` | 64 | Only VMs backing at least this much are reclaimed from. |
| `memory.expected_fraction`, `min_expected_mib` | 0.25, 256 | A profile's expected use when it names none: the fraction of its most memory, at least the minimum. A VM is placed by its normal memory, or its expected use when that is more: the most memory (`memory_mib`) is what it may grow to while the node has room, not what the node holds for it. |
| `memory.max_ceiling_mib` | 65536 | The largest VM this node runs. |
| `balloon.deflate_on_oom` | `"auto"` | Whether a VM out of memory may take back memory from its balloon by itself, up to its most memory. `auto` turns it on for a VM only while the node can back every VM's most memory beside the reserve, the low watermark and the node agent; on a node whose VMs' most memory adds up to more, a VM out of memory stops its own processes instead. `true` or `false` forces it. Decided when a VM starts fresh; a VM that resumes keeps what it had. |

The `[lifecycle]` section is how a VM sleeps and wakes on this node:

| Setting | Default | What it does |
|---|---|---|
| `lifecycle.pause_on_idle` | true | An idle VM is paused in place (memory kept) instead of written to disk at once. |
| `lifecycle.pause_snapshot` | true | A paused VM is snapshotted in the background, so sending it to disk later is only a stop. |
| `lifecycle.pause_max_s` | 86400 | The **upper bound** on how long any VM stays paused. Each VM's own limit is its profile's `pause_max_s` (default 300 s), set in the portal. |
| `lifecycle.idle_tick_ms` | 500 | How often VMs are checked for idleness. |
| `lifecycle.restore_mode` | `uffd` | How a snapshot is restored: `uffd` (pages on demand, with the working set prefetched), `file`, or `auto`. |
| `lifecycle.ws_record_ms`, `ws_max_pages` | 2000, 65536 | The working set recorded after a restore (longer while a client waits for the VM's first answer: until this long after it, at most 60 s), and its largest size. |
| `lifecycle.journal_gib`, `journal_ram_pct` | 0, 5 | The suspend journal's size: `journal_gib`, or that share of the host's RAM (at least 8 GiB). |
| `lifecycle.merge_delay_ms`, `merge_parallel` | 3000, 8 | When and how many suspend records are merged in the background. |
| `lifecycle.stop_parallel`, `stop_timeout_s`, `stop_cleanup_s` | 32, 120, 30 | Stopping the agent: VMs suspended at once, how long that may take, then the clean-up. The service manager's stop timeout must be longer than their sum. |
| `lifecycle.wake_lead_ms`, `wake_tick_ms`, `min_sleep_s` | 500, 100, 5 | Timed wakes: how early a VM is resumed before igni asked, and the shortest sleep worth taking. |
| `lifecycle.hook_timeout_ms` | 30000 | Each image hook in the guest. |
| `lifecycle.before_suspend_timeout_ms`, `flush_timeout_ms`, `attach_timeout_ms` | 60000 each | Those guest steps. |

`storage.keep_policy = "pressure"` (the default) keeps a VM that was sent to disk *hot* (its key and volume mapped) while there is room, so it still wakes in about 150 ms; `keep_max_s` (86400) and `keep_max_producers` (2000) bound that.

## Warm bases and disk space on a node

A VM's first start restores from a **warm base**: a snapshot of a template VM that has booted the image and started igni, built once per image, profile layer, memory ceiling and vCPU count, and shared by every VM of that shape. Building it writes the guest's whole memory to the data disk (8 GiB for an 8 GiB ceiling), so on a slow disk it takes minutes.

| Setting | Default | What it does |
|---|---|---|
| `image.warm_base` | true | Build and use the warm base. `false`: every fresh start of that image boots the VM afresh (cold boot): slower to come up, since igni starts inside the VM, and its first suspend writes its whole memory; no base is built for its starts. Re-provisioning a sleeping VM onto a new image (`prepare`) still builds one. |
| `image.base_snapshot_s_per_gib` | 30 | How long the base's snapshot may take: `firecracker.api_timeout_s` plus this for every GiB of the guest's memory ceiling (300 s for 8 GiB). A cold-booted VM's first suspend gets the same. Raise it for a disk slower than about 35 MB/s. |
| `image.base_wait_s` | 30 | How long a VM's start waits for a base that is being built. Then the VM boots afresh and the base is built on. |
| `image.base_retry_s` | 60 | After a base build fails, the wait before it is built again, doubled for each failure in a row, at most an hour. VMs boot afresh meanwhile. |
| `storage.min_free_mib` | 2048 | Free space the data filesystem keeps. A base build (which also needs its guest's memory size) and an idle suspend are refused below it, and a profile layer build below it plus 1 GiB on the disks of `layer_builder.work_dir` and the layers directory: the VM keeps running, the gateway asks again later. |
| `firecracker.api_timeout_s` | 60 | Any other single request to a VM's Firecracker. |

Only one base is built at a time. Every VM that needs it waits on that one build, and a request the gateway gives up on does not stop it. A failed build leaves nothing on the disk, and the node removes any half-built base (`bases/*.build`) when it starts and every hour. A base stays while any sleeping VM's snapshot was taken over it, so VMs still asleep on the previous image resume from it as long as the node still serves that image (`[[images]]`). A new image always needs a new base.

Watch these in [OpenTelemetry](/docs/fleet/opentelemetry): `igni_node_events_total` with `igni.event` `storage_refusals` (steps refused for disk space), `base_builds_failed` and `base_builds_swept`, and `igni_node_disk_available_bytes`. Alert when the first two rise.

## The guests' DNS resolver

A guest resolves names through the resolvers in its `/etc/resolv.conf`. Unset, that is the image's own, `8.8.8.8`, and the node adds no rule for it: under `internal` egress it is reachable only if you allow it yourself. To use your network's resolver instead — Azure's `168.63.129.16`, a VPC's `.2` address, an internal DNS server — name it in the node agent's file:

```toml
[network]
egress_interface = "eth0"
guest_dns = ["168.63.129.16"]
```

| Setting | Default | What it does |
|---|---|---|
| `network.guest_dns` | `[]` (the image's `8.8.8.8`) | Up to three IPv4 addresses, in the order a guest tries them. Each is reachable from every VM on port 53 (TCP and UDP) under either egress, and nothing else on it is: the node adds that rule itself (`guest-dns` in `nft list ruleset`), so drop any `[[network.allow]]` entry or host rule you added for DNS. On a host with Docker or another firewall that drops forwarded packets, see [A firewall on the node host](#a-firewall-on-the-node-host). |

The resolvers are handed to the guest on its kernel command line (`igni.dns=`), so they apply to a VM booted after the change. A suspended VM and the warm bases were booted with the old resolver: with `guest_dns` set, its value is part of every snapshot's key, and a change boots those VMs afresh at their next wake (their volume kept, their memory not) instead of resuming a guest whose resolver is no longer allowed. More than one resolver needs a guest image newer than Fleet 0.1.8 (its igni-init reads one); one works with every image. `--check` prints the setting, and refuses an address that is not IPv4, more than three, or `igni.dns=` in `[image] boot_args` alongside it.

## The node itself

A VM reaches nothing on the node it runs on, at any of the node's addresses and under any egress, but the `guest_dns` resolvers and what `[[network.allow]]` opens. If igni server, a module, a reverse proxy or a package mirror runs on the node, allow the address and port the guests connect to:

```toml
[[network.allow]]
name = "igni server"
cidr = "203.0.113.10/32"
ports = [443]
```

Before Fleet 0.2.1 a VM with `internet` egress also reached what listened directly on the node's public IPv4 address, without an entry.

## Internet narrowed to a profile's hosts

An organisation admin can narrow a VM profile's internet to a list of host names and ports (`egress_hosts` on the profile, Fleet 0.2.0 with a node announcing `egress_hosts`). A VM on such a profile reaches `[[network.allow]]` and those hosts, and nothing else. The node's settings stay the outer bound: a node without `network.egress = "internet"`, or an air-gapped one, gives no internet, so the list opens nothing there.

- **Every DNS question of the guest goes to the node agent.** The VM's own table redirects port 53 to a resolver the agent serves on the tap's host side (`172.16.0.1`), whatever resolver the guest names. A listed name is asked of `network.guest_dns` (else the host's own resolvers, never loopback), its addresses are added to the VM's own sets for the answer's TTL (at least a minute, at most an hour, and ten seconds more) and only then answered; the guest is told no TTL above an hour, and a later lookup extends the time; any other name is refused (`REFUSED`), so nothing reaches the internet through DNS either. AAAA questions are answered the same way into the IPv6 sets when `network.ipv6` is on; without it they get an empty answer, because the guest has no IPv6. HTTPS and SVCB questions always get an empty answer.
- **The VM's table accepts** `network.allow` first, drops `network.blocked`, keeps the connections made under this list, accepts an address in its sets on a listed port, and drops everything else. A destination in `network.allow` is never checked for a name. A listed name that resolves to an address in `network.blocked` does not open it: the guest learns the address and cannot reach it.
- **On TCP 443 and 80, by name.** The VM's TCP to 443 and 80 goes to a check the agent serves in the VM's namespace. It reads the TLS server name (SNI) or every HTTP request's `Host` and forwards the connection to its original address only when the profile lists that name for that port. A CDN address a listed host shares with others therefore opens only the listed host. Nothing is decrypted. Refused: a ClientHello without a server name or with ECH, HTTP/2 without TLS, `CONNECT`, a request whose target names another host, and ambiguous framing (two lengths, a length and chunked, a chunk extension). HTTP is read strictly: a bare CR or LF, a control character, a `Host` that is not a name with an optional port, or a target that is neither a path nor an `http(s)` URL is refused too. HTTP gets a `403`; TLS is closed. Counted as `egress_names_forwarded` and `egress_names_refused` in the agent's status; a refusal is logged with the namespace and the name, 20 a minute for each VM at most.
- **One host per HTTP connection.** A second request for another host ends the connection. A WebSocket works as a connection's first request, and passes bytes freely only after the server answered `101`; any other `Upgrade` header is left out of the request.
- **Limits.** A VM has at most 256 connections through the check at once; one more is closed at once. A connection ends after an hour without a byte in either direction, so an event stream, a long poll or a WebSocket that is silent for longer needs a keep-alive.
- **A change applies to open connections.** A host taken off the list loses the VM's open connections to it on 443 and 80 at once; on other ports no new connection is made, and one already open lasts until either side closes it. Taking the internet away ends them all, and so does narrowing the whole internet to a list.
- **What the name check cannot see.** Inside TLS, a request may name another host than the server name did ("domain fronting"), and the server decides what it answers. List a host on a shared address only if you trust its provider to keep the two apart.
- **QUIC is dropped.** UDP to 80 and 443 is dropped, so browsers and HTTP/3 clients fall back to TCP, where the name is checked.
- **Other ports stay by address.** A listed host's other ports are allowed by its resolved addresses, so an address it shares with others lets the VM reach them on those ports.
- **A gateway sends the list only to a node with the capability.** An older node gets no internet for such a profile at all, never the whole internet.
- **While the agent is down, it fails closed.** The VM's DNS gets no answers, its open connections to 80 and 443 end with the agent, and new ones are refused, since the check is gone. On other ports a connection already open, and the addresses already in its sets, keep working until their time runs out. No VM runs on after a restart: the new agent kills the Firecrackers its predecessor left, and each VM gets its resolver and checks again at its next start.

## IPv6 for the VMs

Off by default (`network.ipv6 = false`): the guests have no IPv6, and nothing in the rules, the snapshot keys or the warm bases' names changes. Set `network.ipv6 = true` to give them IPv6 under the same egress as IPv4:

- Each guest gets `fd00:16::2/64` behind its tap (`fd00:16::1`), from the kernel arguments `igni.ip6=` and `igni.gw6=`, which `igni-init` reads. Its veth gets `<link_net6>:<slot>::2/64` (`network.link_net6`, a `/48`, default `fd00:17::`), and the node NATs it out of `network.egress_interface` (table `ip6 igni_node6`).
- `internal` reaches only the IPv6 entries in `[[network.allow]]` (an entry may be an IPv6 address or CIDR; `::/0` and the VMs' own links are refused). `internet` reaches anything outside `network.blocked6` (by default: loopback, unspecified, IPv4-mapped, the NAT64 prefixes, discard, documentation, unique local `fc00::/7`, link-local and multicast) and outside the node's own networks. A profile's hosts reach only their AAAA addresses, with the same TTL clamp and the same name check on 443 and 80 as IPv4.
- The node closes its own networks by itself: its own addresses, and every network directly on one of its links, read from its routes every few seconds, are unreachable for a VM unless `[[network.allow]]` opens them. Internal hosts behind a router, with global IPv6 addresses, are not known to the node: put their prefixes in `network.blocked6`.
- The host needs a global IPv6 address and a default IPv6 route on `network.egress_interface`. Turning it on sets `net.ipv6.conf.<egress>.accept_ra = 2` first (with forwarding on, the kernel otherwise stops taking router advertisements there and the host's own IPv6 route can lapse), then `net.ipv6.conf.all.forwarding = 1`.
- With `network.ipv6` off, a VM's AAAA questions get an empty answer, and an IPv6 entry in `[[network.allow]]` fails `--check`.
- IPv6 is part of each snapshot's key: turning it on or off boots suspended VMs and warm bases afresh at their next wake (volumes are kept, memory is not), in a network namespace made again with IPv6 or without it.
- A host firewall whose ip6tables `FORWARD` chain drops must accept `igv*` itself; see the firewall section below.

## The guests' apt archive

A person's `apt-get` inside a VM, and igni's shell tool, read the archive in the guest image's `sources.list`. In a published image that is Canonical's (`archive.ubuntu.com`, and `security.ubuntu.com` for `noble-security`). If your VMs cannot reach it — an air-gapped site, or egress that allows only an internal mirror — name your mirror in the node agent's file, and every VM uses it with the published image:

```toml
[guest_apt]
archive = "http://apt.internal:8080/ubuntu"
```

| Setting | Default | What it does |
|---|---|---|
| `guest_apt.archive` | unset (the image's own sources) | The Ubuntu archive for all three pockets (`noble`, `noble-updates`, `noble-security`), components `main universe`, so the mirror must carry `noble-security` too (a mirror of `archive.ubuntu.com` does). `http://` or `https://`, a host name or IPv4 or bracketed IPv6 address, an optional port and path; no user, query or fragment, at most 200 characters. |
| `guest_apt.check_valid_until` | `true` | apt's `Valid-Until` check. Set `false` for a dated snapshot or a frozen mirror whose `Release` files have expired; only with `archive`. |

Packages stay verified. Each line names Ubuntu's archive key (`signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg`), so the mirror must serve Ubuntu's signed `Release` files unchanged: a mirror or a caching proxy (apt-mirror, aptly's mirror, apt-cacher-ng, Artifactory or Nexus as a remote), not a repository you re-sign with your own key. Plain `http://` is safe for that reason. An `https://` mirror needs a certificate the image already trusts (a public CA); one signed by an internal CA fails in the guest, so give it `http://`.

The mirror is not opened for you: under `internal` egress, or when it is on a private address or on the node itself, add it to `[[network.allow]]` (its IPv4 address, and its port). The archive is handed to the guest on its kernel command line (`igni.apt_archive=`), and when the VM's volume is attached the image mounts a `sources.list` naming it, read-only, over the image's. Nothing is written into the VM's own disk, so removing the setting brings the image's sources back at the next boot; a person adds their own sources in `/etc/apt/sources.list.d/`. It applies to a VM booted after the change: with `archive` set, its value is part of every snapshot's key, so a change boots suspended VMs and the warm bases afresh at their next wake (their volume kept, their memory not), and a paused or suspended VM keeps the archive it was booted with until then. Profile layer builds are not affected: they keep `[layer_builder]`'s sources. `--check` prints the setting and refuses a URL outside the rule above, `check_valid_until = false` with no archive, and `igni.apt_archive=` or `igni.apt_check_valid_until=` in `[image] boot_args`. It needs a guest image newer than Fleet 0.1.12; an older image ignores the argument and keeps its own sources.

## A firewall on the node host

The node forwards each guest's traffic from its veth (`igv<slot>`) out of `network.egress_interface`, and its own table (`igni_node`) accepts what the guest may reach: the `guest_dns` resolvers, `[[network.allow]]`, and under `internet` egress anything outside `network.blocked`. A forwarded packet passes every firewall chain on the host's forward hook, though, and a drop in any of them is final: an accept in `igni_node` does not stop another chain from dropping the same packet. Docker sets the iptables `FORWARD` chain's policy to `DROP`; ufw does by default (`DEFAULT_FORWARD_POLICY="DROP"`). On such a host, without more, every guest's DNS lookups and egress are dropped although the node's own rules accept them.

So when the iptables `FORWARD` chain can drop (its policy is `DROP`, or it has rules), the node agent accepts its guests' traffic there too, in a chain of its own:

```text
-A FORWARD -j IGNI-FORWARD
-A IGNI-FORWARD -s 10.200.0.0/16 -i igv+ -m comment --comment igni-guests-out -j ACCEPT
-A IGNI-FORWARD -d 10.200.0.0/16 -o igv+ -m conntrack --ctstate RELATED,ESTABLISHED -m comment --comment igni-guests-back -j ACCEPT
```

(`10.200.0.0/16` is `network.link_net`.) It accepts only packets from the VMs' veths and the replies back to them, so Docker's containers and the rest of the host keep their own rules; and it does not decide what a guest reaches: the `igni_node` table and each VM's namespace still drop everything outside `guest_dns`, `[[network.allow]]` and the VM's egress, whatever `IGNI-FORWARD` accepts. Docker keeps the chain across its restarts (it re-inserts its own jumps above it); a firewall reload that flushes it (`ufw reload`, `iptables -F`) is undone within 5 seconds, with a warning in the agent's log. The agent takes the chain out when it stops. On a host whose `FORWARD` chain drops nothing it adds nothing, and adds the chain if Docker or a firewall starts dropping later.

The agent keeps only the IPv4 `FORWARD` chain. With `network.ipv6` on, a host whose ip6tables `FORWARD` chain drops (Docker with IPv6 enabled, ufw with IPv6) drops the guests' IPv6 too: accept `igv*` there yourself (`ip6tables -I FORWARD -i igv+ -j ACCEPT` and `-o igv+ -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT`), as for IPv4 the agent's own chain does.

A forward chain in another nftables table cannot be answered from iptables: firewalld's (`table inet firewalld`), or one in your own `/etc/nftables.conf` with `policy drop`. The agent names such a chain in a warning at start; accept interfaces `igv*` there (firewalld: put them in a zone that forwards, such as `trusted`), or the guests' DNS and egress fail.

`--check` (run as root) ends with what it found, as comments:

```text
# host forward firewall: Docker makes the iptables FORWARD chain drop by default (policy DROP); the agent accepts its guests' forwarded traffic there in chain IGNI-FORWARD (from igv+ in 10.200.0.0/16, and replies back), jumped to first from FORWARD, put back within 5s if removed, taken out when the agent stops: in place. What a guest reaches is still decided by the igni_node table.
ok
```

and a `# WARNING host forward firewall:` line for each nftables chain it cannot answer.

## Each VM in a cgroup of its own

Each VM's Firecracker runs in a cgroup of its own, outside the node agent's service, with a memory limit of its own: twice the VM's memory ceiling plus `firecracker.vm_memory_overhead_mib` (128). Twice, because a suspend writes the VM's changed memory to `/dev/shm` before it is saved, and that counts against the VM too. A VM that goes over its limit is killed alone, never left hung: should the kernel find nothing in its cgroup it may kill, the node agent kills it itself (its log says `stuck at its cgroup's memory limit`, or that the kernel has no memory for the VM's pages). Under memory pressure on the whole host, the kernel kills a VM before anything else: VMs run at `oom_score_adj` 500, the agent at -900 (the unit's `OOMScoreAdjust`), and the unit's `OOMPolicy=continue` keeps one process killed for memory from stopping the unit. Before this, every VM ran inside the agent's unit, and a single out-of-memory kill stopped the unit and every VM on the node.

`firecracker.vm_cgroup` decides where:

| Value | Each VM runs in |
|---|---|
| `auto` (default) | `systemd` when systemd is the init system, else `cgroupfs`, else `none` with a warning |
| `systemd` | a transient scope, `igni-vm-<id>.scope` in `igni-vms.slice` (`/sys/fs/cgroup/igni.slice/igni-vms.slice/`), made with `systemd-run --scope` and ordered before the agent's unit, so a shutdown stops the agent, which suspends the VMs, first |
| `cgroupfs` | a cgroup v2 directory, `/sys/fs/cgroup/igni-vms/igni-vm-<id>`, for a host without systemd |
| `none` | the agent's own cgroup, as before: no limit per VM |

`--check` says which, for example:

```text
# vm cgroups: a systemd scope per VM in igni-vms.slice (memory limit 2 x the VM's ceiling + 128 MiB, oom_score_adj 500; stopped after igni-node-agent.service)
```

A stop or restart of the agent suspends its VMs, as before. If the agent dies instead (a crash, an out-of-memory kill), its VMs keep running in their cgroups, but the agent cannot take them over: the next start stops them, and they boot afresh at their next wake. `systemctl stop igni-vms.slice` stops every VM on the node without suspending them.

## The gateway's queue

Running limits and priorities are set on igni server's portal and reach the gateway as a document it long-polls ([How a VM sleeps and wakes](/docs/fleet/how-vms-sleep-and-wake#limits-priority-and-the-queue)). `[queue]` holds what is the gateway's own:

| Key | Default | What it does |
|---|---|---|
| `max_wait_s` | 900 | The longest a client that offered `igni.queue.v1` waits for room (60–3600). Only in config mode, against an igni server without running limits; igni server's value wins otherwise. |
| `aging_step_s` | 60 | A waiter moves up one priority level every this many seconds (10–600). Config mode only, as `max_wait_s`. |
| `max_queued_connections` | 2000 | Waiting queue-capable connections one instance holds; one more is closed 1013 `busy, retry`. |
| `queued_frame_every_s` | 15 | A waiting client gets a `queued` frame at least this often. Keep it under your proxies' and load balancers' idle timeouts. |
| `capacity_poll_wait_s` | 25 | How long one long-poll of igni server's running limits waits (0–30). |
| `org_max_awake` | 0 | Config mode only: an organisation with this many producers awake waits behind every organisation under it (0: off). |

## Every setting and its default

What `--check` prints for the smallest node agent file (a test node with file keys):

```toml
air_gapped = false
allow_plaintext_keys = true
data_dir = "/var/lib/igni"
images = []

[api]
unix_socket = "/run/igni/node-agent.sock"

[balloon]
base_hint_timeout_ms = 500
default_normal_mib = 1024
deflate_on_oom = "auto"
enabled = true
free_page_hinting = true
free_page_reporting = false
grow_below_mib = 256
grow_step_mib = 512
headroom_mib = 512
hint_timeout_ms = 300
idle_settle_ms = 5000
inactive_settle_ms = 500
min_grant_mib = 32
min_shrink_mib = 64
pause_settle_ms = 300
psi_grow_avg10 = 10.0
psi_timeout_ms = 500
reporting_order = 3
settle_after_idle_s = 3
settle_before_pause = "idle"
settle_ms = 3000
shrink_after_s = 30
shrink_slack_mib = 256
stall_ticks = 5
stats_interval_s = 1
stats_stale_ms = 2500

[firecracker]
api_timeout_s = 60
binary = "/usr/local/bin/firecracker"
gid = 200000
jailer = "/usr/local/bin/jailer"
log_level = "Warn"
prespawn = 32
uid_base = 200000
vm_cgroup = "auto"
vm_memory_overhead_mib = 128
volume_cache = "Writeback"
volume_iops = 20000
volume_mib_s = 400

[guest_apt]
check_valid_until = true

[image]
base_retry_s = 60
base_snapshot_s_per_gib = 30
base_wait_s = 30
bind_timeout_s = 60
boot_args = "console=ttyS0 reboot=k panic=1 pci=off quiet ro rootfstype=squashfs init=/sbin/igni-init"
kernel = "/var/lib/igni/image/vmlinux"
ready_timeout_s = 120
rootfs = "/var/lib/igni/image/rootfs.squashfs"
version = "base"
warm_base = true

[keys]
provider = "file"

[layer_builder]
command = "/opt/igni/fleet/image/profile/build_layer.sh"
enabled = false
offline = false
timeout_s = 7200
work_dir = "/var/lib/igni-node/layer-build"

[layer_trust]
keys = []
revoked = []

[lifecycle]
after_restore_delay_ms = 0
attach_timeout_ms = 60000
before_suspend_timeout_ms = 60000
flush_timeout_ms = 60000
guest_call_timeout_ms = 10000
hint_before_suspend = false
hint_threshold_mib = 64
hook_timeout_ms = 30000
hot_threshold = 0.8
idle_tick_ms = 500
journal_full_wait_ms = 30000
journal_gib = 0
journal_ram_pct = 5
journal_warn_pct = 75
merge_delay_ms = 3000
merge_parallel = 8
min_sleep_s = 5
park_port = 0
pause_max_s = 86400
pause_on_idle = true
pause_snapshot = true
prefetch_direct_threads = 1
prefetch_populate = false
prefetch_threads = 8
restore_mode = "uffd"
resume_readahead = false
status_timeout_ms = 2000
stop_cleanup_s = 30
stop_parallel = 32
stop_timeout_s = 120
stream_connect_timeout_ms = 5000
trim_before_suspend = false
wake_lead_ms = 500
wake_tick_ms = 100
warm_stream_port = 8765
warm_stream_s = 5
ws_compression = "lz4"
ws_max_pages = 65536
ws_record_grace_ms = 50
ws_record_ms = 2000
ws_record_until = "window"
ws_zstd_level = 1
wsz_verify = false
zero_removed_ms = 20

[memory]
expected_fraction = 0.25
high_watermark_mib = 3072
interval_ms = 1000
low_watermark_mib = 2048
max_ceiling_mib = 65536
min_expected_mib = 256
reclaim_min_rss_mib = 64

[network]
allow = []
blocked = [
    "10.0.0.0/8",
    "172.16.0.0/12",
    "192.168.0.0/16",
    "169.254.0.0/16",
    "100.64.0.0/10",
]
egress = "internal"
egress_interface = "eth0"
guest_dns = []
ipv6 = false
link_net = "10.200.0.0"
link_net6 = "fd00:17::"

[storage]
allow_swap = false
expire_tick_s = 30
fence_check_ms = 2000
keep_mapped_s = 600
keep_max_producers = 2000
keep_max_s = 86400
keep_policy = "pressure"
keys_dir = "/var/lib/igni/keys"
min_free_mib = 2048
offload_after_s = 604800
read_ahead_kb = 128
state_encryption = "fscrypt"
volume_size_gb = 8
volumes_dir = "/srv/igni/volumes"

[telemetry.otlp]
# telemetry: off (no OpenTelemetry collector configured; nothing is built or sent)
```

And for the smallest gateway file:

```toml
[autoscale]
cooldown_s = 300
idle_after_s = 600
min_nodes = 1
target_utilization = 0.75

[background]
busy_backoff_max_s = 300
busy_backoff_s = 10
erasures_per_node = 2
max_load_per_cpu = 1.5
prestarts_per_node = 2
slot_lease_s = 600

[compliance]
alert_cooldown_s = 600
idle_erasure_tick_s = 60
idle_erasures_per_tick = 200
idle_erasures_queued_per_node = 50
overdue_after_s = 300

[database]
pool_size = 16
url = "postgres://gateway:***@db:5432/gateway"

[drain]
grace_s = 300
moves_per_minute = 60
rebalance_imbalance = 0.3

[events]
backoff_max_s = 600
deliver_method = "deliver_service_events"
deliver_timeout_s = 45
max_attempts = 5

[health]
dead_after_s = 15
poll_ms = 2000
suspect_after_s = 6

[igni_server]
alg = "ES256"
client_id = "gateway"
feed_wait_s = 25
poll_producers_ms = 5000
poll_wakes_ms = 2000
private_key_file = "/tmp/c/key.pem"
url = "https://igni.example"

[layers]
build_timeout_s = 7200
copy_timeout_s = 1800
retry_after_s = 300
retry_max_s = 21600
wake_wait_s = 20

[licence]
file = "/etc/igni/licence/licence.json"

[nodes]
ensure_timeout_s = 120
request_timeout_s = 30
static_nodes = []
stream_port = 8765
stream_timeout_s = 15

[placement]
expected_fraction = 0.25
lease_s = 60
max_overcommit = 4.0
min_expected_mib = 256
reserve_mib = 512

[provisioning]
enabled = true
per_minute = 60
rollout_batch = 10

[public]
allowed_origins = []
hold_timeout_s = 20
listen = "0.0.0.0:8443"
max_buffered_messages = 256
max_page_bytes = 33554432
max_reconnects = 3
page_timeout_s = 30
pre_wake = true
pre_wake_per_ip_per_minute = 30
reconnect_window_s = 300

[queue]
aging_step_s = 60
capacity_poll_wait_s = 25
live_first = true
max_queued_connections = 2000
max_wait_s = 900
org_max_awake = 0
queued_frame_every_s = 15
reserved_workers = 2
workers = 8

[telemetry.otlp]
# telemetry: off (no OpenTelemetry collector configured; nothing is built or sent)
```

Every field and its default live in the code — `crates/gateway/src/config.rs` and `crates/node-agent/src/config.rs` — and the per-component references spell out the sections that matter in production: see the [gateway reference](/docs/fleet/gateway-reference#configuration) and the [node agent reference](/docs/fleet/node-agent-reference#configuration), which also covers each VM's own egress.

## Where to go next

- **[Deploying the gateway and the node agent](/docs/fleet/deployment)** — the Helm chart, Compose file and systemd unit that write and mount these files.
- **[Node agent reference](/docs/fleet/node-agent-reference)** — VM isolation, per-VM egress and the full configuration surface.
- **[Gateway reference](/docs/fleet/gateway-reference)** — the licence clock, metrics and the egress guarantee.
- **[OpenTelemetry: Fleet in your own Grafana](/docs/fleet/opentelemetry)** — `[telemetry.otlp]`: traces and metrics to your own collector, and what they carry.
