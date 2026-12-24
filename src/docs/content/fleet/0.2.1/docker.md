A workspace VM can run Docker. The guest image carries the container runtime, the Compose plugin and `iptables`; the daemon runs inside the VM and starts with the volume attach; and its data lives on the workspace's volume, so the images, the containers' writable layers and the named volumes survive a new guest image or a new profile.

This page is how to use it: what the image gives you, how a profile runs a stack, where Docker's data lives, how big the volume has to be, what a suspend and a fresh boot do to a running stack, how to reach a service in a VM from outside the node, what is not supported, and where Docker's own data goes when the workspace is erased.

## What the image gives you

The guest base image is built with `docker.io`, `docker-compose-v2` and `iptables` from the archive the image is built from (`image/rootfs/build_base.sh`), so a workspace has Docker without a profile layer and without a second package source. The build checks each of them before the image is packed (`image/rootfs/check_base.sh`), and the versions it built with are in the image's `base.json`, under `tools`: Docker 29.1.3, containerd 2.2.1, iptables 1.8.10 and Compose 2.40.3.

The daemon's own settings are `/etc/docker/daemon.json` in the image:

```json
{
  "firewall-backend": "iptables",
  "iptables": true,
  "storage-driver": "overlay2",
  "exec-opts": ["native.cgroupdriver=cgroupfs"]
}
```

Each of those is there for a reason in this kernel.

- **`"firewall-backend": "iptables"`.** The guest kernel is Firecracker 1.17.0's 6.1 configuration merged with the fragment in `image/kernel/igni.config`. It has nftables' tables (`CONFIG_NF_TABLES`) but **not** the `inet` family (`CONFIG_NF_TABLES_INET` is not set) and not `CONFIG_NF_TABLES_NETDEV`. Docker's own nftables backend needs the `inet` family, so on this kernel the symptom is that the daemon's rules do not apply. The legacy backend is built in in full (`CONFIG_NETFILTER_XTABLES`, `CONFIG_NETFILTER_XTABLES_COMPAT`, `CONFIG_IP_NF_IPTABLES`, `CONFIG_IP6_NF_IPTABLES`, `CONFIG_IP_NF_NAT`, `CONFIG_IP6_NF_NAT`), so with `"iptables": true` the daemon writes the rules the legacy backend understands and they take effect.
- **`"storage-driver": "overlay2"`.** The daemon's data root is a plain ext4 directory on the volume, so overlay2 has a filesystem it can write to (see [Where Docker's data lives](#where-dockers-data-lives)).
- **`"exec-opts": ["native.cgroupdriver=cgroupfs"]`.** There is no systemd in a guest, so the systemd cgroup driver has nothing to talk to.

**A profile may add its own, and the three above stay.** A VM profile's layer is a *site* layer: the guest checks it against the base, mounts it **below** the base (so nothing in it can shadow a file of the base) and lets it add only ([Profile layers](/docs/fleet/operations#profile-layers-a-vm-profiles-packages)). `/etc/docker/daemon.json` and `/etc/igni/docker.env` are the one exception to that: a profile whose setup script writes either of them is not refused (rules R3 and R4 name these two paths), because the guest reads them and merges them with the base's own.

The merge is per key. The base's file is the floor and the profile's own copy is over it: a profile that wants `"registry-mirrors"` or `"log-driver"` gets it, and its layer builds. The three keys above are the node's, whatever the profile says: the firewall backend stays `iptables` (the kernel has no inet family for the nftables backend), the cgroup driver stays `cgroupfs` (no systemd in a guest) and the storage driver stays `overlay2` (the data root is plain ext4). A profile's `"/etc/igni/docker.env"` works the same way: `IGNI_DOCKER=0` keeps the daemon out of that profile's VMs.

The daemon's log says what happened: one line names the keys the profile changed and the keys the node enforced (`/run/igni/dockerd.log`). The file the daemon reads is the merged one, in `/run/igni/dockerd.json`.

Inside a VM you can still change them, for that VM: write `/etc/docker/daemon.json` in the VM's own writable layer, which covers the base's `/etc`, and the daemon reads it at its next start (`pkill -x dockerd`; the keeper starts it again). The file belongs to the VM, so it is carried over with the rest of the writable layer when the image or the profile changes ([What a workspace keeps](/docs/fleet/operations#what-a-workspace-keeps-across-restarts-sleep-and-upgrades)).

## The daemon

The daemon runs inside the VM, and only the guest's kernel and network namespace see it: the bridge it makes, the rules it writes and the cgroups it creates are the VM's own. The node's firewall, its cgroups and its network are untouched.

**It starts with the attach.** The guest supervisor keeps it alive (`/usr/lib/igni/docker-keep`): it waits for the data root to be mounted, runs `containerd` and then `dockerd`, and starts the pair again if either of them dies. A daemon without its runtime is dead, so the two go together. A VM whose volume never comes runs no daemon at all, and a warm base snapshot (taken before the attach) holds none.

Inside the VM, `docker` talks to the daemon as usual:

```bash
docker info                       # the daemon's data root, storage driver and firewall backend
docker compose up -d              # a stack from a compose file
docker compose ps
docker logs <container>
docker system df                  # what Docker uses of the volume
```

There is no `docker.service` to start or stop: the keeper is what runs the daemon. Root can keep it down with `touch /run/igni/docker.stop` — the daemon stays down while that file is there, and it is in `/run`, so the flag is gone after a reboot. Remove it and the keeper brings the pair back within a few seconds.

**Who gets a daemon.** Docker is root inside the VM: the image's `igni-agent` user is in the `docker` group, so a command that can talk to the daemon can reach everything in the VM, igni included. So the daemon runs in a person's VM, and in an app's or a space's VM only when its igni server profile turns Docker on (Fleet 0.2.1, a node announcing `docker_flag`). The node writes its decision to `/run/igni/docker.node` before the volume is attached and at every ensure-running; with `0` the keeper keeps the daemon down, and stops a running one, whatever the profile's own `docker.env` says. A node from before 0.2.1 is told nothing and runs it in every VM.

## A profile that runs a stack

A profile that wants Docker does not install it any more: it is in the base. What the profile adds is the stack — the compose file, its configuration, the images it needs.

**A profile that installed Docker itself is refused.** A profile layer may only add, and it may not add a command the base already has on its PATH (rule R7, for `/usr/local/bin`, `/usr/sbin` and `/usr/bin`). A profile that put `containerd`, `docker`, `dockerd`, `runc` or an `iptables` command in `/usr/local/bin` — from a tarball, a setup script or a package that installs there — is refused at its next layer build, and its workspaces stay down until the profile is fixed. The refusal says what to do: `R7: /usr/local/bin/containerd: the base has the command containerd on its PATH (/usr/bin/containerd): the base provides this command: take it out of the profile's packages or setup script`. Take the package or the line of the setup script out; the base provides the command. A new guest image is staged beside the one a node serves, so a profile's layer for the new base can be built before the node is switched to it (`igni-node-agent layers prebuild --image <version>`): a refused profile is printed as `failed` with this reason, and the node is switched only when every layer is built.

- **No apt packages.** `docker.io`, `docker-compose-v2` and `iptables` are in the base, at the versions the image was built from. A profile that asks for them again gets the same versions from the same archive and changes nothing; a profile that asks for a different version would replace files of the base, which the add-only rules refuse (rule R3).
- **Its own `daemon.json` is merged, not replaced.** See [What the image gives you](#what-the-image-gives-you): a profile may write `/etc/docker/daemon.json` and `/etc/igni/docker.env`, and the guest merges them over the base's.
- **The stack's own files** — the compose file, its `.env`, an entrypoint script — go in the profile's layer, or in `/workspace` in the VM.
- **A volume of at least 20 GiB** for container work (see [Volume size](#volume-size)).

The recipe that needed a loop-mounted ext4 file for `/var/lib/docker`, because Docker's overlay storage cannot stack on the guest's overlay root, is not needed either: the data root is a plain ext4 directory on the volume already (see below).

The stack is then started inside the VM with `docker compose up -d`, by a person, by a command in the VM, or by the app that owns the VM. A worked example of the whole profile — the stack's compose file and a `docker-stack` command that starts it — is in the Fleet repository, as `image/profile/examples/docker.json` and the `docker-setup.sh` it names.

## Where Docker's data lives

The data root is `/var/lib/docker` in the VM, and it is the volume's own directory: the attach path binds `{VOL}/docker` there (`image/rootfs/files/usr/lib/igni/guest.py`). So the images, the containers' writable layers, the named volumes and the build cache are all on the workspace's volume, next to the producer's own files.

The same path without the bind, in the guest's own filesystem, would not do: the guest's system directories are an overlay (the producer's writable layer over the read-only base), and Docker's overlay storage cannot stack on an overlay — it would fall back to `vfs`, which keeps a full copy of every image layer: slow, and many times the disk.

Because the data root is on the volume and not in the writable layer, it survives what an image or a profile change does to that layer. The whole of [What a workspace keeps](/docs/fleet/operations#what-a-workspace-keeps-across-restarts-sleep-and-upgrades) applies to it as to the producer's files: it is kept across a pause, a suspend, a restart, a new guest image and a new profile, and it goes when the VM is erased or discarded.

The bind is in the guest's mount namespace, so it comes back with the snapshot after a suspend and a wake; a cold boot binds it again with the attach.

## Volume size

Everything Docker keeps is on the workspace volume: images, containers' writable layers, named volumes and build cache. A VM profile's default volume is 10 GiB (`CLOUD_VM__STANDARD_VOLUME_GIB`); a node configured with a 4 GB default gave a workspace 3.9 GB usable, which runs a small stack and little more. The `postgres:17` and `redis:7` images alone take 584 MB.

**For container work, set the profile's volume to at least 20 GiB**, and more for large images or image builds. A volume can grow later (up to the profile's maximum, `CLOUD_VM__STANDARD_VOLUME_MAX_GIB`) but never shrinks. Inside the VM, `docker system df` shows what Docker uses, and `docker image prune` and `docker builder prune` reclaim it.

Memory: the daemon and its runtime hold about 100 MB of the VM's own memory. They are inside the guest, so they come out of the profile's ceiling, and the node's admission sees them like any other of the VM's pages. A profile with a 6 GiB ceiling, 3 GiB normal and 2 vCPUs ran Postgres and Redis easily, at about 1.3 GB of host memory with the stack up.

## Pulling images, and air-gapped sites

`docker pull` needs a registry. With internet egress (`internet: true` on the VM profile, on a node whose `network.egress = "internet"`), Docker Hub and other public registries work as on any host.

An **air-gapped** site has two ways:

- **`docker load`.** Copy an image archive (`docker save` elsewhere) into the workspace and run `docker load -i image.tar`. This needs nothing changed anywhere.
- **A registry mirror on your network.** Add it to the node's `[[network.allow]]` (name or address, and port), and point Docker at it in the VM's own `/etc/docker/daemon.json` — the writable layer's copy, written inside the VM (see [What the image gives you](#what-the-image-gives-you)) — for example `"registry-mirrors": ["https://registry.example.internal"]`. Add `"insecure-registries"` only for a plain-HTTP mirror you accept. A pull of `postgres:17` then comes from the mirror. A profile layer can set this too: its own `daemon.json` is merged over the base's, so `"registry-mirrors"` in the profile's setup script is in effect.

## What a suspend and a fresh boot do to a running stack

**A pause and a suspend keep the stack running.** The VM's memory is snapshotted to disk and restored, so the daemon and its containers come back as the same processes, with the same container IDs and start times, and a container's own state in a Docker volume survives. The proof on a KVM host did exactly this: the same containers, the same `StartedAt`, a restart count of zero, and the published port answering from the host before and after a suspend to disk and a wake.

**A fresh boot does not.** A new guest image, a new profile layer, a lost node or a killed VM start the VM again with an empty memory. The daemon comes back with the attach, and containers with a restart policy (`restart: unless-stopped` in a compose file) come back with it; the rest do not, and a database whose last transactions were not flushed to its volume has lost them. The producer's own files and Docker's data are on the volume either way, so a fresh boot costs the running processes and nothing else.

## Reaching a service in a VM from outside the node

The guest cannot open a port on the node: the VM has no route to the host's interfaces and the node's rules decide what a guest reaches. The host publishes the service.

- **The host publishes it by destination NAT**, from a host port to the VM's private address and port, and the source must be in the node's `[[network.allow]]` — the same list igni server and the paid modules are reached through ([Node agent reference](/docs/fleet/node-agent-reference)). The VM's private address is fixed for that VM, so the rule keeps working across a suspend and a restore.
- **The port the host forwards must be the port Docker published inside the guest.** Docker's own DNAT matches the published port, so a compose file with `- "443:80"` is reached on the guest's 443 and not on 80; a host rule that forwards to the guest's 80 arrives at a port nothing listens on. Forward the port as it is published.
- **Usually nobody has to.** The stack and the agents that use it are normally both inside the VM and reach it over the guest's own network. Publishing is for a client outside the node.

## Keeping a workspace awake

A VM that nothing talks to is paused after its idle timeout (10 seconds by default) and suspended to disk later; a stack inside it keeps its state, but a request has to wake the VM before it is served.

An app can hold its workspace awake for a **keep-awake window** (Fleet 0.1.17 and igni server 0.15.0 or newer): it asks igni server (`PUT /v1/apps/{app_id}/keep-awake` with the seconds wanted, or `/v1/apps/{app_id}/spaces/{external_id}/keep-awake` for one of its spaces; `GET` reads the window, `DELETE` ends it), igni server caps the window by the platform's cap and the VM profile's, and until the deadline the node neither pauses nor suspends that VM, whatever the idle timers say; a paused VM is unpaused when the window arrives. The node caps every window at `[lifecycle] keep_awake_max_s` (3600 s), and the window survives a restart of the node agent. A held VM is a running VM: it counts toward the organisation's running limits and the node's committed memory. An organisation over its quota of awake VM time starts nothing asleep, held windows included ([Running Fleet](/docs/fleet/operations#when-an-organisations-awake-time-runs-out)).

## What is not supported

- **VMs inside the VM.** The workspace is a Firecracker microVM with no nested virtualisation (`CONFIG_KVM_GUEST` without `CONFIG_KVM`). Anything that needs `/dev/kvm` does not run: Docker Desktop, VM-based runtimes (Kata, Firecracker), or `kind` and minikube with a VM driver. Ordinary containers, including `--privileged` ones, run, and the VM itself is the isolation boundary.
- **A second daemon, or a daemon of your own.** The keeper runs one `containerd` and one `dockerd` and restarts the pair. A daemon you start yourself fights it for the same sockets and the same data root.
- **A registry in the image.** `docker pull` needs the internet or a mirror (see [Pulling images](#pulling-images-and-air-gapped-sites)).
- **Docker's data on the guest's own filesystem.** The data root belongs on the volume; a `data-root` in a `daemon.json` puts it in the writable layer instead, where every image or profile change copies it and it is not the volume's own directory.

## Where Docker's data goes when the VM is erased

Erasing a VM erases its volume, and with it the images, the containers' writable layers and the named volumes. A discarded VM keeps them until it is erased. [Discarding and erasing](/docs/fleet/operations#discarding-and-erasing) has the difference.

## Where to go next

- **[How a VM sleeps and wakes](/docs/fleet/how-vms-sleep-and-wake)**: pause, suspend and the fresh boots that restart the daemon.
- **[Running Fleet](/docs/fleet/operations)**: what a workspace keeps, and the VM profile settings, including the volume size.
- **[Node agent reference](/docs/fleet/node-agent-reference)**: per-VM egress and `network.allow`.
