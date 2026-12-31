The two components deploy differently, because the gateway is a network service and the node agent runs microVMs on a KVM host. The manifests and their references ship in every release, as its `deploy.tar.gz`; deploy the gateway first, then register node agents with it. For what the host itself must provide, and the fields these manifests fill in, see [What a host needs, and configuring the binaries](/docs/fleet/configuration).

## Getting the release

A Fleet release is one signed OCI artefact, `ghcr.io/ignite-ember/igni-fleet:0.2.3`, and it is public: no login is needed. It holds the binaries, the gateway's container image, the guest image, their SBOMs and `deploy.tar.gz` — the Helm chart, the Compose file, the gateway's image recipe, the node agent's systemd unit, `fetch-release.sh` and the example configs, as they were when the release was built. One signature over `SHA256SUMS` covers all of it. With `oras`, `cosign` and the release public key, `cosign.pub`:

```bash
oras pull ghcr.io/ignite-ember/igni-fleet:0.2.3 -o fleet-0.2.3 && cd fleet-0.2.3
cosign verify-blob --key cosign.pub --insecure-ignore-tlog=true \
  --signature SHA256SUMS.sig SHA256SUMS
sha256sum -c SHA256SUMS
tar -xzf deploy.tar.gz
```

Every release from 0.1.8 carries `cosign.pub` beside `SHA256SUMS.sig`, and the same key is committed as `deploy/cosign.pub` in the repository. Check the artefact's copy against one you got another way before you rely on it: its fingerprint, `openssl pkey -pubin -in cosign.pub -outform DER | sha256sum`, is `acc100125a7a7aad63b13c98f446562545b864058bbb04ebf5216071a88b90d8`.

On an air-gapped site the same artefact comes in igni server's [offline update bundle](/docs/server/offline-updates); mirror it to your own registry and pull it from there. The commands below run in that directory.

## The gateway

A **Helm chart** (`deploy/gateway/chart`) on Kubernetes, or a **Docker Compose** file (`deploy/gateway/compose.yaml`) on a single host. The chart writes the whole `gateway.toml` from its values and mounts every secret and certificate it names as a file; it refuses `helm install` with a named reason for each thing it will not guess — the image, igni server's identity, the database DSN, the nodes listener's certificates. Its image is published with every release from 0.2.2: `ghcr.io/ignite-ember/igni-gateway:<version>`, linux/amd64, public and signed with the release key (`cosign verify --key cosign.pub --insecure-ignore-tlog=true ghcr.io/ignite-ember/igni-gateway:0.2.3`). The Compose file names it already; the chart asks for it, so that a cluster without internet access is never sent there by a default:

```bash
helm install fleet-gateway ./deploy/gateway/chart --namespace fleet --create-namespace \
  --set image.repository=ghcr.io/ignite-ember/igni-gateway --set image.tag=0.2.3 \
  --set igniServer.url=https://igni.example.com --set igniServer.clientId=<platform-client-id> \
  --set-file secrets.igniServerKey=platform-key.pem \
  --set secrets.databaseUrl='postgres://gateway:...@pg.internal:5432/igni_gateway' \
  --set public.tls.existingSecret=gw-public-tls --set licence.existingSecret=fleet-licence
```

**Without internet access**, the same image, with the same digest, is in the release as `igni-gateway-image.tar`, under its signature. `docker load -i igni-gateway-image.tar` puts it on a single host; for a cluster, copy it to your own registry and name that in `image.repository`:

```bash
digest=$(tar -xOf igni-gateway-image.tar index.json | jq -r '.manifests[0].digest')
oras cp --from-oci-layout "igni-gateway-image.tar@$digest" \
  registry.example.com/igni/igni-gateway:0.2.3
```

To build your own instead, on another base or with your own CA certificates, use `deploy/gateway/Dockerfile.release` with the release directory as the context: no source and no compiler.

The gateway migrates its own schema on start under an advisory lock, so there is no separate migration step, and more than one replica is safe. Node agents reach it over mutual TLS the gateway terminates, so that listener is published with TLS passthrough, not an L7 ingress.

## The node agent

A **systemd unit** (`deploy/node-agent/igni-node-agent.service`) on each KVM host, not a container: it runs as root for the jailer, dm-crypt, namespaces and fscrypt, with a long stop timeout so a stop suspends every VM to disk rather than losing it. Each VM runs in a systemd scope of its own with its own memory limit, outside the unit, and the unit keeps the agent last in line for the kernel's out-of-memory killer ([Each VM in a cgroup of its own](/docs/fleet/configuration#each-vm-in-a-cgroup-of-its-own)). `deploy/node-agent/fetch-release.sh` does the same pull and checks on the host, lays the binaries and guest image out, and unpacks `deploy.tar.gz` to `/opt/igni/fleet/deploy`; `deploy/node-agent/README.md` is the full install and config reference. `node-agent.example.toml` shows a production shape (OpenBao Transit keys, internal-only egress).

One trusted node is the **layer builder** (`[layer_builder] enabled = true`, with your deployment's layer signing key): it builds the layer of every VM profile with packages or a setup script. On that node `fetch-release.sh` also unpacks the release's build tools (`layer-tools.tar.gz`) and pulls Fleet's own copy of the pinned Ubuntu snapshot, `ghcr.io/ignite-ember/igni-apt-snapshot:<date>`, checked with the same release key, to `/opt/igni/fleet/apt-snapshot/tree`: a layer build reads the packages that copy holds from the disk and only the rest from Canonical's snapshot service (`FLEET_APT_SNAPSHOT=0` skips the pull, `FLEET_APT_SNAPSHOT_REPO` names a mirror of it on your registry). See [Profile layers](/docs/fleet/operations#profile-layers-a-vm-profile-s-packages).

## Monitoring

The gateway serves `/metrics` for a Prometheus scrape (the chart's `monitoring.serviceMonitor`). To see Fleet in your own Grafana with traces too, point both binaries at your OpenTelemetry collector: `[telemetry.otlp] endpoint` in each file, or `OTEL_EXPORTER_OTLP_ENDPOINT` (the chart's `extraEnv`, the Compose file's `environment`, a drop-in for the systemd unit). Nothing is sent unless you do, and nothing goes anywhere else. [OpenTelemetry: Fleet in your own Grafana](/docs/fleet/opentelemetry) has every setting, span and metric.

## Where to go next

- **[Running Fleet](/docs/fleet/operations)** — the portal pages, erasure and what a lapsed licence refuses.
- **[Node agent reference](/docs/fleet/node-agent-reference)** — the host service, its API and the per-VM egress upgrade note.
- **[Gateway reference](/docs/fleet/gateway-reference)** — the state model, the producer feed and the egress guarantee.
- **[Offline updates](/docs/server/offline-updates)** — carrying the signed Fleet artefact into an air-gapped network.
