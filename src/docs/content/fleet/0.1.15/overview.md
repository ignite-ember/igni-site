**Fleet** gives each person and each app in your organisation its own igni agent, in its own microVM, on your servers. An idle VM is paused and then suspended to disk, and woken when something needs it: a person connecting, a command, an event from a service, or a task the agent scheduled. It is a paid module. These pages cover what it is made of, what it needs, how it ties into igni server, and what is not finished.

> **Note:** Fleet is at **0.1.12** and versions on its own cadence, in the `ignite-ember/igni__cloudvm` repository. Its gateway and node agent now ship with deployment manifests — a Helm chart and a Compose file for the gateway, a systemd unit for the node agent (see [Deployment](/docs/fleet/deployment)) — and clients can reach it: the SDK's `igni-client` discovers a person's cloud igni from igni server, and the desktop app has a Local/Cloud switch. The node agent still needs a real KVM host. Read [what is not finished](/docs/fleet/operations#what-is-not-finished) before planning a rollout.

A Fleet release is a **signed set of binaries and a guest image, not a runnable container**: the gateway, node agent, `cvm` and guest-agent binaries, the guest kernel and read-only base, their SBOMs and the deployment manifests (`deploy.tar.gz`), pushed as one signed OCI artefact to `ghcr.io/ignite-ember/igni-fleet:0.1.12` and carried in igni server's [offline update bundle](/docs/server/offline-updates). The node host pulls and verifies it with `deploy/node-agent/fetch-release.sh`; you build the gateway's own container image from the release's signed binary with `deploy/gateway/Dockerfile.release`. Running Fleet still needs a licence.

## What runs where

Every **producer** gets one VM. A producer is a person in your organisation, an app (a review bot, an integration), or a space — one end user of an app. Each VM runs the same igni backend the desktop app runs, against the producer's own `/workspace`, with igni as root inside the guest.

| Component | Binary | Where it runs | What it does |
|---|---|---|---|
| Gateway | `igni-gateway` | Anywhere that reaches the nodes and igni server | The only thing clients connect to. Authenticates, wakes and routes, delivers events and commands, provisions VMs. Keeps its state in PostgreSQL. Enforces the licence. |
| Node agent | `igni-node-agent` | One per KVM host | Runs the microVMs: boot, pause, suspend, restore, volumes, encryption. |
| Guest agent | `igni-guest-agent` | Inside every VM | Talks to the node over vsock only. It never opens a network socket. |

The VMs are **Firecracker** microVMs on KVM. Fleet uses Firecracker 1.17.0 with a patch for snapshots, run under Firecracker's jailer with its seccomp policy.

### What a VM's shell has

The guest image is Ubuntu 24.04 with igni installed, and the tools an agent's commands reach for are on `PATH` in every workspace, from boot, with no profile layer:

| Tool | Version |
|---|---|
| `node` (igni's `.igni/workflows/*.mjs` run with it) | Node.js 26.14.0, the active LTS |
| `python3`, `pip`, `uv`, `uvx` | Python 3.12; uv 0.13.12 |
| `ruff`, `pytest` | 0.17.6, 9.2.0 (in the system Python, not igni's own) |
| `git`, `curl`, `wget`, `jq`, `yq`, `sqlite3`, `make`, `rg`, `fd` | Ubuntu's, from the pinned snapshot; `yq` is mikefarah's 4.54.3 |

Each is a pinned version, checked against a SHA-256 or Ubuntu's signed archive when the image is built, and run once before the image is packed. `pip install` works as root in the system Python (Ubuntu would otherwise refuse it as an externally managed environment) and lands on the producer's own writable layer; scripts that `pip install --user` or `uv tool install` put in `~/.local/bin` are on `PATH`. npm is not in the image yet: every current npm release bundles a `node-tar` with HIGH advisories fixed only in a later major, which the image's vulnerability gate refuses. A VM profile's `npm` packages still work: the profile layer's build installs them with an npm of its own, run by the base's `node`, into `/usr/local/lib/node_modules` with their commands in `/usr/local/bin`, and that npm never reaches a VM. A profile's packages become a site layer, which may not add a command the base already has (rule R7), so an npm package whose command the base has (`node`, `jq`, `rg`) is refused by name, and so is a profile that brings its own `node` (apt's `nodejs`), `yq` (apt's), `uv`, `ruff` or `pytest` (pip's); Ubuntu's `jq`, `wget`, `sqlite3`, `make`, `ripgrep` and `fd-find` in a profile are harmless. The tools add about 75 MiB to the compressed image; a VM reads them from disk only when something runs them, so boot and wake times do not change.

Each component has a reference of its own: the [gateway](/docs/fleet/gateway-reference), the [node agent](/docs/fleet/node-agent-reference) and the [guest agent protocol](/docs/fleet/guest-protocol-reference) between the node and the VM.

## Where to go next

- **[How a VM sleeps and wakes](/docs/fleet/how-vms-sleep-and-wake)** — pausing, suspending, restoring and the elastic memory behind them.
- **[What a host needs, and configuring the binaries](/docs/fleet/configuration)** — the KVM host, and the gateway and node-agent config files.
- **[Deploying the gateway and the node agent](/docs/fleet/deployment)** — the Helm chart, the Compose file and the systemd unit.
- **[Running Fleet](/docs/fleet/operations)** — the portal, erasure, licensing and what is not finished.
- **[Administering your organisation](/docs/server/administering-your-organisation)** — apps, VM profiles, commands in VMs and VM credentials, in igni's portal.
