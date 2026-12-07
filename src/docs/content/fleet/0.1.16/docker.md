A person's or an app's cloud workspace can run Docker: the container runtime, Compose, bridge networking with DNS between containers, and containers that keep running through a pause, a suspend to disk and a wake. This page is the recipe: the profile that installs Docker, how a session starts it, where its data goes and how big the volume must be, pulling images on an air-gapped site, and what does not work.

## The recipe: a profile layer with Docker

Docker comes from the distribution's own packages, installed into the VM profile's read-only layer like any other package. On the VM profile in igni's portal, set:

| Field | Value |
|---|---|
| apt packages | `docker.io docker-compose-v2 iptables` |
| setup script | the contents of `image/profile/examples/docker-setup.sh` |
| volume | at least 20 GiB (see [Volume size](#volume-size)) |
| internet | on, unless the site uses a registry mirror (see [Pulling images](#pulling-images-and-air-gapped-sites)) |

No privileged paths are needed. The same recipe as a layer spec, for building a layer by hand with `igni-layer build`, is `image/profile/examples/docker.json`.

What the layer holds:

- **The runtime.** `dockerd`, `docker`, `containerd`, `runc` and `iptables` from Ubuntu's archive, and the Compose v2 plugin (`docker compose`). Their systemd units are dropped by the build, as every startup file is: nothing in a VM reads them.
- **The `docker` group.** docker.io's install adds it. The build moves it out of the rewritten `/etc/group` into a signed accounts file, and the guest adds it to the base's own account files when it mounts the layer (rule R10 in `docs/layer-signing.md`). Any package that adds a system user or group builds the same way, as long as it only adds: it may not change or remove an entry of the base, take uid or gid 0, add a group with a privileged name (`sudo`, `admin`, `adm`, `shadow`, `disk` and others), or give an added user a privileged primary group.
- **Two files from the setup script.** `/etc/docker/daemon.json` puts Docker's data root on the workspace volume, and `/usr/bin/igni-docker` starts the daemon.

The layer is about 85 MB, and its build takes about 10 seconds plus the downloads.

## Starting Docker

A VM has no init system, and nothing starts `dockerd` at boot. Starting it at boot would add its startup time to every cold boot and restore of every VM of the profile, even a VM that never runs a container. Instead, the first command that needs Docker starts it:

```bash
igni-docker                     # start dockerd if it is not answering, print its version, data root and storage driver
igni-docker compose up -d       # the same, then run `docker compose up -d`
igni-docker run --rm hello-world
igni-docker stop                # stop dockerd; its containers stop with it
```

`igni-docker` is idempotent. If a `dockerd` is already answering, it reuses it. Two sessions starting it at once get one daemon, because a lock serialises them. It starts `dockerd` detached from the session, logs to `/var/log/dockerd.log`, and waits until the daemon answers, for up to 60 seconds (`IGNI_DOCKER_WAIT_S`). Once it is running, plain `docker` works too.

**PATH.** Nothing needs to change. `docker`, `dockerd` and `igni-docker` are in `/usr/bin`, and the Compose plugin is in `/usr/libexec/docker/cli-plugins`, where `docker` finds it. The layer adds nothing to `/etc/profile.d`.

**Pause, suspend and wake.** A VM's memory is kept through a pause and restored after a suspend, so `dockerd` and its containers carry on where they were. Postgres and Redis containers answered straight after both, with their data intact. After a **fresh boot**, Docker is not running again until the next `igni-docker`. A fresh boot happens after a profile or image change, a node loss, or a rebuilt layer. Containers started with `--restart unless-stopped` (or `restart: unless-stopped` in Compose) come back when the daemon does.

## Where Docker keeps its data

`/etc/docker/daemon.json` sets the data root to `/vol/docker`, on the workspace volume (ext4).

The default, `/var/lib/docker`, does not work well here. In a VM, `/var` is itself an overlay (the producer's writable layer over the read-only base), and Docker's overlay storage cannot stack on an overlay. Docker would fall back to `vfs`, which keeps a full copy of every image layer: slow, and many times the disk.

`/vol/docker` lives next to the producer's files and outside the writable system layer. A profile or image change, which resets that layer, keeps the images and volumes. Erasing the VM erases them with everything else.

## Volume size

Everything Docker keeps is on the workspace volume: images, containers, named volumes and build cache. A VM profile's default volume is 10 GiB (`CLOUD_VM__STANDARD_VOLUME_GIB`). A node configured with a 4 GB default gave a workspace 3.9 GB usable, which runs a small stack but not much more. The `postgres:17` and `redis:7` images alone take 584 MB.

**For container work, set the profile's volume to at least 20 GiB**, and more for large images or image builds. A volume can grow later (up to the profile's maximum) but never shrinks. Inside the VM, `docker system df` shows what Docker uses, and `docker image prune` and `docker builder prune` reclaim it.

Memory: a profile with a 6 GiB ceiling, 3 GiB normal and 2 vCPUs ran Postgres and Redis easily, at about 1.3 GB of host memory with the stack up.

## Pulling images, and air-gapped sites

`docker pull` needs a registry. With internet egress (`internet: true` on the VM profile, on a node whose `network.egress = "internet"`), Docker Hub and other public registries work as on any host.

An **air-gapped** site has two ways:

- **A registry mirror on your network.** Add it to the node's `[[network.allow]]` (name or address, and port), and point Docker at it in the setup script's `daemon.json`, for example `"registry-mirrors": ["https://registry.example.internal"]`. Add `"insecure-registries"` only for a plain-HTTP mirror you accept. A pull of `postgres:17` then comes from the mirror.
- **`docker load`.** Copy an image archive (`docker save` elsewhere) into the workspace and run `igni-docker load -i image.tar`.

## IPv6 inside containers

The guest kernel ships with the IPv6 netfilter tables Docker's `ip6tables` needs (`CONFIG_NF_TABLES_IPV6`, with IPv6 NAT and filter). On older kernels, Docker logged `ip6tables ... table nat: Operation not supported` warnings, and IPv4 was unaffected. The tables are built in and do nothing until Docker creates one. A VM that never runs Docker pays nothing for them at boot, and the kernel's loaded image grew by about 4 KB.

## What does not work

- **VMs inside the VM.** The workspace is a Firecracker microVM with no nested virtualisation. Anything that needs `/dev/kvm` does not run: Docker Desktop, VM-based runtimes (Kata, Firecracker), or `kind` and minikube with a VM driver. Ordinary containers, including `--privileged` ones, run, and the VM itself is the isolation boundary.
- **Starting at boot.** Docker starts on first use, never at boot (see [Starting Docker](#starting-docker)).
- **Docker's data under `/var`.** Docker falls back to `vfs`. Keep the data root on `/vol`.

## Where to go next

- **[How a VM sleeps and wakes](/docs/fleet/how-vms-sleep-and-wake)**: pause, suspend and the fresh boots that restart Docker.
- **[Node agent reference](/docs/fleet/node-agent-reference)**: per-VM egress and `network.allow`.
- **[Running Fleet](/docs/fleet/operations)**: the VM profile settings, including the volume size.
