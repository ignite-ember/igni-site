Every run of igni assembles one `Settings` object out of a stack of files, and the order they are applied in is the whole story. This page lists the files, the directories they live in, the order they win in, and the same user/project/local tiering as it applies to agents, skills, commands and plugins. Read it when a setting you wrote is not taking effect, or when you are deciding where a setting belongs — your home directory, the repository, or a sysadmin-controlled file.

## The two directories

There are two config directories and they hold different things:

- `~/.igni` — this machine's state and credentials (`credentials.json`, `igni.db`, the per-project `projects/<id>/state.db`, the group-policy cache), plus your personal settings.
- `<project>/.igni` — the project's own configuration and the files a team would share.

Both have a legacy spelling, `.ember`, from before the product settled on its name. `home_config_dir()` and `project_config_dir()` return the `.igni` path, fall back to `.ember` when only that one exists on disk, and prefer `.igni` when both do. A separate one-shot migration renames `.ember` to `.igni`; it refuses when the destination already exists, never merges two directories, and never follows a symlink.

That fallback covers the settings merge only. The agent, skill, command and plugin loaders build their paths from the `.igni` constant directly, with no legacy branch — so on an unmigrated machine your config is still found but your agents and skills are not. The user-config writer (`/model` persistence) also always writes `~/.igni/config.yaml`.

## config.yaml versus settings.json

Two file formats sit side by side in each directory, and they contribute different things.

| File | Format | What it contributes |
|---|---|---|
| `config.yaml` | YAML | Any top-level key of `Settings` — `models`, `permissions`, `safety`, `storage`, `context`, `guardrails` (see [PII refusals](/docs/core/permissions-and-safety#pii-refusals)), … |
| `settings.json` | JSON | Only the top-level `permissions` block is lifted into `Settings` |

The whitelist is literally one entry: `_JSON_KEYS_TO_LIFT = ("permissions",)`. The `hooks` block in a `settings.json` is deliberately *not* lifted — the hook loader reads those files itself, so lifting them would create two sources of truth. A test pins that. Missing and malformed `settings.json` files are skipped silently; a syntax error there will not stop the backend from starting, it will just quietly not apply.

## The merge order

`SettingsMergePlan.default` owns precedence. It builds an ordered list of tiers and folds each into an accumulator; later tiers win because their `apply` runs last.

| # | Source | Notes |
|---|---|---|
| 0 | Built-in defaults | The `Settings` Pydantic `Field` defaults, seeded before the plan runs |
| 1 | `~/.igni/config.yaml` | User global |
| 2 | `~/.igni/settings.json` | `permissions` only |
| 3 | `~/.igni/settings.local.json` | `permissions` only |
| 4 | `<project>/.igni/config.yaml` | Project, meant to be committed |
| 5 | `<project>/.igni/settings.json` | `permissions` only |
| 6 | `<project>/.igni/config.local.yaml` | Project, personal |
| 7 | `<project>/.igni/settings.local.json` | `permissions` only |
| 8 | CLI flags | |
| 9 | Org group policy | The pack your group ships, read from the local cache and applied only if igni server's signature on it verifies — see below |
| 10 | `managed-settings.yaml` | Sysadmin / MDM |

Merging is a deep merge: dict values recurse, everything else — including lists — replaces outright. So a project `permissions.deny` list replaces the user-level one rather than appending to it. When no `project_dir` is passed, the current working directory is used.

**In the cloud, tiers 1–7 are skipped.** An igni running in a [Fleet](/docs/fleet) VM reads no settings file under `~/.igni` or the workspace's `.igni`. What it runs with comes from the image, the CLI, group policy and managed policy. The table above is the desktop's. A few other things differ inside a VM:

- **The decision model.** A VM starts no decisions service and downloads no model. Bypass's last check asks igni server's relay (`{api_url}/v1/decisions`) with the VM's own token, which forwards to the decisions service your operator runs beside the server (or set `IGNI_DECISIONS_URL` to a shared one). A server running none answers 503; the VM then uses the rules alone and does not ask again for up to five minutes. See [Running the decision model](/docs/server/running-the-decision-model).
- **Sign-in.** A sign-in igni server did not answer (network, timeout, 5xx) is tried again after 5, 15, 30, 60 and 120 seconds before the person is asked to sign in again; a refusal is never retried.
- **Telemetry.** A VM's igni exports to the collector its group policy names in `telemetry.otlp`, by the same rules as a desktop's (see [OpenTelemetry](#opentelemetry-to-your-own-collector-only)): none named, nothing exported, and a guest image without igni-core's `otel` extra exports nothing and logs why. Its calls to igni server, the decisions relay among them, carry the run's `traceparent`, so a turn is one trace from the VM to Laya.
- **Models.** The first message after a VM starts waits up to 15 seconds for the server's model list instead of failing with "No model configured", and the model a person picks is kept in igni's database across restarts. A model switch waits the same 15 seconds; with no list by then it fails with the `not_ready` code and "the model list has not arrived from igni server yet; try again shortly", nothing switched, instead of calling the model unknown. igni-client asks again by itself for up to a minute.

**These environment variables beat every tier, managed policy included.** They are applied after the merge, by the settings model itself:

| Variable | Effect |
|---|---|
| `IGNI_AIR_GAPPED=1` | Sets `air_gapped: true`, which denies `web_search` and `web_fetch`. It only turns the mode on; unset or false leaves the files' choice. |
| `IGNI_DATABASE_URL` | Sets `storage.database_url`, so state lives in that database (PostgreSQL in the cloud) instead of per-project SQLite files. |
| `IGNI_GROUP_POLICY_TRUSTED_KEYS` | Sets `group_policy.trusted_keys` (comma- or space-separated key thumbprints) — see "Only a pack igni server signed" below. |
| `IGNI_GROUP_POLICY_REQUIRED=1` | Sets `group_policy.required: true`. It only turns it on. |

Validation happens once, at the end: the accumulated dict is passed through `Settings(**payload)` after every tier has run.

## What one turn may spend

```yaml
limits:
  max_tool_calls: 40      # the main agent's and every sub-agent's calls together
  max_turn_seconds: 300   # unset: models.max_run_timeout (300)
  max_turn_tokens: 0      # 0 means no ceiling
  detect_loops: true      # end a turn that repeats the same call with the same arguments
```

`max_turn_seconds` is unset by default, so a turn runs under `models.max_run_timeout`; the example sets it to that value. A turn that reaches a limit ends: the model is told which limit it reached and answers once more in that turn. The clock stops while an approval waits for a person.

## A project's config waits for trust

Tiers 4–7 come with the repository, and anyone who can commit to it writes them. So until you trust the folder, its config may not set `permissions` (rules, categories and `mode`) or `safety` (the protected-path, blocked-command and confirmation lists, the Bypass guard) — those keys are dropped with a warning and the rest of the file applies. Some keys a project may never set, trusted or not: `network`, `air_gapped`, `api_url`, `portal_url`, `update_endpoint`, `plugins.marketplaces`, `storage.data_dir` and `workspace_trust`. What else trust gates, and how you grant it, is on [Permissions & safety](/docs/core/permissions-and-safety#workspace-trust).

**Managed values are final.** A permission field set in `managed-settings.yaml` or your group's policy cannot be loosened by any tier below it, a trusted project included. A managed `shell_execute: ask` holds against a project's `allow: [Bash]`, even though `ask` is the default.

**`workspace_trust` is managed-only.** It is read from `managed-settings.yaml`, the group policy and the environment; in a user's or a project's config or on the command line it is ignored with a warning. `IGNI_WORKSPACE_TRUST_MODE` and `IGNI_WORKSPACE_TRUSTED_REMOTES` can only tighten it — unlike the variables above, they never override a stricter file.

## Why managed policy sits above the CLI

The managed tier is applied last on purpose — the point is that a developer cannot get out from under an org policy by adding `--auto-approve` to the command line. The file is `managed-settings.yaml` in a write-protected OS directory:

| Platform | Directory |
|---|---|
| macOS | `/Library/Application Support/igni` |
| Linux | `/etc/igni` |
| Windows | `%PROGRAMDATA%\igni` (default `C:\ProgramData\igni`) |
| anything else | none — the managed tier is skipped entirely |

The file is parsed as YAML, which also accepts JSON.

The org-group tier sits between the CLI and managed policy, with one asymmetry: a group can *tighten* a permission freely, but it cannot loosen one the CLI set to `deny`. A group policy that tries logs a warning naming the field, because a policy that quietly does not apply is its own kind of surprise. Both the backend and the CLI pass the loader a fetcher that reads the group pack cached on disk, so the tier is live in production. The client re-asks the server for the pack at start, at sign-in, every `group_policy.poll_seconds` (default `300`; `0` turns polling off and checks only at startup), and at once when igni server's notification stream says the person's group or its mode changed. A pack that failed to load is loaded again on the next look, until it succeeds.

## Only a pack igni server signed

The group-policy cache is a directory the person at the keyboard can write. So igni server signs every pack it serves, and igni applies nothing from the cache that does not verify.

**What is signed.** `GET /v1/portal/me/group/pack` returns the pack's usual fields and `signed_pack`: the same content as a compact JWS, signed `RS256` with the key igni server signs its tokens with (`kid` in the header, `typ: igni-group-policy+jwt`), the key published at `/.well-known/jwks.json`. The payload carries the pack (`policy`), `iss` (the server's `PUBLIC_BASE_URL`), `sub` (the person it was served to), `org`, `iat` and a monotonic `version`. There is no `exp`: a cached pack keeps working offline. Nothing that checks an igni token accepts a pack as one.

**What igni checks**, when it fetches the pack and again every time it reads the cache at start-up, before any of it is merged:

- the signature, against a trusted key;
- `iss` against the client's `api_url`;
- `sub` against the person signed in;
- `version` is not older than the newest pack that install has already accepted;
- `org`, when the person's session names an organisation, is that one.

A pack that is missing, unsigned, edited, issued by another server, person or organisation, or rolled back is never merged. The pack's agents, hooks, MCP servers, scripts, workflows, plugin entries and its main agent entry (`group-policy/main-agent/igni.json`) are rebuilt from the verified pack at every start, so an org hook deleted or edited on disk comes back and a file added beside them is removed; with no pack that may apply, they are removed.

A person with no pack gets that answer signed too: `{"no_pack": true, "signed_pack": …}`, whose payload has `policy: null` and `no_pack: true`. igni verifies it and clears the cached pack and everything derived from it; an older pack put back afterwards is refused as a rollback. (Older clients read it as a pack they cannot parse and keep theirs, as they did with the `null` this used to be.) igni stores the JWS exactly as received; the old unsigned `group_settings.json` is gone, and the desktop app verifies the same JWS itself before it reads `air_gapped`, `update_endpoint`, `update_check_ttl` or `runtime_python` from the group's policy.

**Which keys are trusted.** First, keys an administrator pins in `group_policy.trusted_keys` — RFC 7638 thumbprints (a generated key's `kid` is its thumbprint). Otherwise, the JWKS igni fetches from igni server over TLS, cached beside the pack for offline starts. An unpinned cache is only as safe as its directory: it stops a repository or a planted file, not the machine's own user, who could replace the pack and the cached keys together. A pinned key closes that, because a forged pack would need a key only igni server holds. Pin the next key as soon as `tools/rotate_signing_key.py` stages it, before it activates.

**When there is no valid pack.** With `group_policy.required: true`, igni first tries to fetch one if somebody is signed in, and otherwise starts no agent session and tells the person to connect to igni server and sign in. Without it, the pack is ignored with a warning and igni runs on local settings.

`group_policy.trusted_keys` and `group_policy.required` are read **only** from `managed-settings.yaml` and the environment variables above. Set in a user's or a project's config, on the command line or in a group's own pack, they are ignored with a warning.

```yaml
# managed-settings.yaml
group_policy:
  trusted_keys: ["<thumbprint of each key in /.well-known/jwks.json>"]
  required: true
```

## Where igni runs: the group's mode

A verified pack carries a top-level **`mode`**, set by the group's admin on igni server. It says where igni runs for the group's people:

| `mode` | What it means |
|---|---|
| `local` | On their own computers only. |
| `local_and_cloud` | Either, as each person switches in the desktop app. A pack with no `mode`, or one igni does not know, means this: it is how every group worked before there was a choice. |
| `cloud` | In the cloud only. igni on the person's own computer starts no agent run and says *"Your organisation runs igni for you in the cloud."*; the igni in their cloud VM reads the same pack and runs as usual. |

In `cloud` mode, `igni -m` and `igni -p` stop with that message, and the desktop app runs the backend with **`--account-only`**: it serves sign-in, the account calls the app forwards and the group's policy sync, and starts no agent, tools, MCP servers, extensions, scheduler or event pull. A `cloud` group needs igni app 1.0.6 or later; an older desktop ignores `mode` and keeps running igni locally.

## A worked example

```yaml
# ~/.igni/config.yaml — your machine, your keys
models:
  registry:
    gpt-4o:
      api_key: sk-...
```

```yaml
# <project>/.igni/config.yaml — committed, shared with the team
models:
  default: gpt-4o
  registry:
    gpt-4o:
      provider: openai_like
      model_id: gpt-4o
      url: https://api.openai.com/v1
```

Because the merge is per-field, those two combine into one complete registry entry — the definition travels with the repository and the secret never does. igni scans the project's `config.yaml` at startup and warns if it finds a literal `api_key` there, pointing you at `~/.igni/config.yaml` or at `api_key_env`, which names a secret instead of holding it. `config.local.yaml` is not scanned.

Now run `igni --model claude-sonnet-4 -m "..."`. The CLI tier sets `models.default`, beating both files. If a sysadmin's `managed-settings.yaml` pins `models.default`, the flag loses.

## Flags that do more than their name

`--auto-approve`, `--accept-edits`, `--read-only` and `--strict` all set `permissions.mode` (`bypassPermissions`, `acceptEdits`, `plan`, `dontAsk`). They are applied permissive-first, so the strictest flag you pass wins: `--auto-approve --strict` ends up in `dontAsk`.

Two of them bite harder than they read. `--read-only` refuses rather than asks: reads (read-only shell commands, web search and fetch, `read_document`) run, and everything else is refused. `--strict` is deny-by-default for the agent's own tool use, reads included, and it makes your group's hooks ask before they run.

## The same tiering, for everything else

Agents, skills, commands and plugins use the same user → group → project → project-local shape, each with its own explicit priority numbers so the outcome never depends on load order.

| Rank | Agents (`agents/`) | Skills (`skills/`) |
|---|---|---|
| highest | ephemeral (runtime) `10` | `<project>/.igni/skills` `6` |
| | an extension's `<agent>.<variant>.md`, while it runs `6` | |
| | `<project>/.igni/agents` `5` | `<project>/.igni/skills.local` `5` |
| | `<project>/.igni/agents.local` `4` | `<project>/.claude/skills` `4` |
| | `<project>/.claude/agents` `3` | group cache `3` |
| | group cache `2` | `~/.igni/skills` `2` |
| | `~/.igni/agents` `1` | `~/.claude/skills` `1` |
| lowest | `~/.claude/agents` `0` | bundled skills `0` |

In a folder you have not trusted, project plugins are not loaded and a project command's `` !`cmd` `` tokens do not run (the command still loads). Project agents and skills are markdown and load either way.

Markdown slash commands are loaded in order `~/.claude/commands`, `~/.igni/commands`, group cache, `<project>/.claude/commands`, `<project>/.igni/commands` — later roots overwrite earlier ones by name. A file's basename is the command name, so `commands/review.md` is `/review`; the body supports `$ARGUMENTS`, `` !`cmd` `` shell substitution and `@<path>` file inlining.

An extension can replace an agent while it runs: its plugin ships `<agent>.<variant>.md`, and that file is the agent until the extension stops. See [Building extensions](/docs/core/building-extensions).

Plugins — directories containing `.claude-plugin/plugin.json` — are scanned across seven roots: `~/.claude/plugins` (1), `~/.igni/plugins` (2), `<project>/.claude/plugins` (3), `<project>/.igni/plugins` (4), `<data_dir>/group-policy/plugins` (5), `<managed>/.claude/plugins` (6), `<managed>/.igni/plugins` (7). The managed tiers win, and the "you can't `--auto-approve` your way out of org policy" rule extends to "you can't disable an org-enforced plugin".

The `.claude` roots for agents, skills, rules files and hooks are read only while the matching `cross_tool_support` setting is true. There are four of those settings — `agents`, `skills`, `rules`, `hooks` — and all four default to `true`. Markdown commands gate their `.claude` roots on `rules.cross_tool_support`. The plugin loader is not gated at all: `~/.claude/plugins` and `<project>/.claude/plugins` are always scanned.

## OpenTelemetry, to your own collector only

igni can send traces, metrics and logs over OTLP to **your own** OpenTelemetry collector. It is off by default and there is **no default endpoint**: with none configured nothing is exported and the OpenTelemetry SDK is not set up at all. It needs igni-core's `otel` extra (`pip install 'igni-core[otel]'`; the desktop app installs `igni-core[decisions,otel]`); without it a configured endpoint is ignored with a warning.

```yaml
# managed-settings.yaml, or the group policy's settings — not ~/.igni/config.yaml
telemetry:
  otlp:
    endpoint: http://otel-collector.acme.internal:4318   # the collector's base URL
    protocol: http/protobuf        # or grpc (then the endpoint is the gRPC address)
    headers:
      authorization: Bearer <token>
    service_name: igni
    capture_content: false         # the default
```

The block is managed-only: the managed-settings file, the group policy and the environment may set it, and the same block in `~/.igni/config.yaml`, a project's config or on the command line is ignored with a warning. A repository that could name the collector could send its readers' traces anywhere. The environment uses the standard variables and fills only what the organisation left unset: `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_HEADERS` (`key=value,key2=value2`, values URL-encoded), `OTEL_SERVICE_NAME`, and `IGNI_OTEL_CAPTURE_CONTENT=true`. The endpoint must be an `http://` or `https://` URL, and under `air_gapped: true` it must be inside the network, or nothing is exported and a warning says why. A group policy's collector applies without a restart: the export starts, switches or stops when a new pack lands.

With `http/protobuf` igni posts to the endpoint's `/v1/traces`, `/v1/metrics` and `/v1/logs`; with `grpc` the endpoint is the collector's address. Spans and log records go in batches, metrics every 60 seconds.

Exported are spans for each agent or team run, model call, tool call and httpx request. The httpx requests carry `traceparent` to igni server, so one trace follows a turn across the deployment, and a tool call to an MCP server carries it in the call's `_meta` (`traceparent`, and `tracestate`), so a server that traces joins the turn. Spans keep an allow-listed set of attributes: agent or team name, model id and provider, token counts (with the prompt cache's reads and writes when the provider reports them), timings, tool name, outcome, igni's permission decision for a tool call (`igni.permission.decision`), the session id, and on a run span `igni.org.id` and `igni.producer.id`. There are four metrics:

| Metric | Type, unit | Attributes |
|---|---|---|
| `igni.agent.runs` | counter, `{run}` | `agent.name`, `igni.outcome` (`ok`, `error`) |
| `igni.agent.run.duration` | histogram, `s` | `agent.name`, `igni.outcome` |
| `igni.llm.tokens` | counter, `{token}` | `llm.model_name`, `igni.token.direction` (`input`, `output`, `cache_read`, `cache_write`) |
| `igni.tool.calls` | counter, `{call}` | `tool.name`, `igni.outcome` (`ok`, `error`, `denied`), `igni.permission.decision` |

Each token direction is the provider's own figure: Anthropic's `input` leaves out the tokens the cache read and wrote, so a Claude prompt is `input` + `cache_read` + `cache_write`; an OpenAI-compatible or Gemini provider's `input` already includes its `cache_read`, and it reports no `cache_write`.

igni uses the OpenTelemetry SDK's default sampler, `parentbased_always_on`, and honours `OTEL_TRACES_SAMPLER` and `OTEL_TRACES_SAMPLER_ARG` for the traces it starts itself. A run the igni app started continues the app's trace. To cut the volume of a busy deployment, sample at the collector rather than in igni.

Prompts, responses, file content, tool arguments and results, error messages, stack traces and full URLs are not exported unless `capture_content: true`, which exports spans as recorded. Set it only for a collector that may hold your source.

**Logs.** igni's own log records, INFO and up (the lines its log file keeps), go to the same collector, each with the trace and span it was written in. Each message is redacted first: credentials, JWTs, API keys, the value of any `key=value` or `key: value` whose key names a password, secret, token, API or access key, private key, authorization, credential or cookie, and every URL cut to its scheme, host and port, each replaced by `[redacted]`. A message is cut at 8,192 characters. An exception keeps its type; its message and stack trace go only with `capture_content: true`.

**The window's spans.** While igni exports, its status says so (`status_update.telemetry.enabled`), and the igni app times what a person waits for. The app hands those spans to igni (`telemetry_export`, OTLP/JSON) and igni exports them with its own pipeline, credentials and rules, as `service.name` `igni-app`: at most 512 spans a batch and 3,000 a minute, every string redacted and cut to 256 characters. The window never reaches the collector. The app's `user_message`, `command`, `hitl_response_batch` and `rpc_request` carry the span's `traceparent`, and igni continues it: the run, and a server span per RPC (`rpc <method>`), join the window's trace. Only igni's own window may call `telemetry_export`; an extension or an SDK client is refused.

**Extensions.** An extension's process igni starts is given the same collector as the standard `OTEL_*` variables, with its manifest's version in `OTEL_RESOURCE_ATTRIBUTES` and no `OTEL_SERVICE_NAME` (it reports as its extension id), and its sandbox may reach the collector's host and port. While igni exports nothing it is told nothing, and a bundle cannot name a collector of its own.

**The decisions service** (Laya) exports when `OTEL_EXPORTER_OTLP_ENDPOINT` names a collector in its own environment, as `igni-decisions`, with the `otel` extra installed (`igni-core[decisions,otel]`); the one a desktop backend starts is given the backend's collector, or none. Each `/v1/predict` and `/v1/decide` call is a server span continuing the caller's `traceparent`, so igni → igni server → Laya is one trace. Its metrics:

| Metric | Type, unit | What it counts |
|---|---|---|
| `igni.decisions.duration` | histogram, `s` | Time to answer a call |
| `igni.decisions.queue.duration` | histogram, `s` | Time a call waited behind others for the model; approvals go first |
| `igni.decisions.inference.duration` | histogram, `s` | Time the model spent answering |
| `igni.decisions.model.load.duration` | histogram, `s` | Time a call waited for the model to load, recorded from 50 ms |
| `igni.decisions.questions` | counter, `{question}` | Questions asked of the model, times the contexts they were asked about |
| `igni.decisions.active` | up-down counter, `{call}` | Calls being answered or waiting now, by route only |
| `igni.decisions.model.loaded` | gauge, `1` | 1 once the model is loaded, else 0 |

Its WARNING-and-up log lines go too, redacted. The contexts and questions asked, and Laya's answers, are never exported.

**Resource.** Every igni process reports `service.name`, `service.namespace` (`igni`), `service.version` and `service.instance.id` — a random id for each process, never the host's name. A deployment environment named in `OTEL_RESOURCE_ATTRIBUTES` (`deployment.environment.name`, or the older `deployment.environment`) is reported under both names.

This is separate from Agno's own run telemetry to `os-api.agno.com`, which igni keeps off unless `AGNO_TELEMETRY=true` is set explicitly, and overrules under air-gapped mode.

## Things that will bite

- **Unknown keys are silently ignored.** `Settings` is a plain Pydantic model with no `extra` configuration, so a typo'd or obsolete top-level key is dropped without a word. An obsolete block from an older template — `knowledge:`, say — is simply ignored.
- **Lists replace, they do not append.** Re-declaring `permissions.deny` at a higher tier discards the lower one entirely.
- **`settings.json` carries only permissions** into `Settings`. Everything else you put there is either read by a dedicated loader (hooks) or ignored.
- **A last migration step touches `models.registry`.** After every other tier has run, rows whose URL contains the substring `ignite-ember.sh` are candidates for replacement by the shipping defaults. The match is a plain substring on the whole URL, not a hostname comparison, so staging and dev subdomains match too. The shipped default registry is empty, so on a default install there is nothing to replace those rows with and the tier changes nothing.
- **A model's output limit is its entry's `max_tokens`.** For a cloud model that is the `max_output_tokens` igni server reports (an admin's, the connection's, or what the provider's model listing said). With none, an OpenAI-compatible or Gemini request sends no limit and the provider's own maximum applies, while an `anthropic` entry gets 8,192, since the Messages API requires a value, and igni logs once per model that the connection should set the real one. No model name decides a limit.
- **Prompt caching is on for an `anthropic` model.** The tool list, the system prompt and the conversation carry `cache_control`, so each step of a turn reads everything before it from the cache and writes only what it added. `prompt_cache_ttl` on the registry entry is how long a cached prompt lives: `5m` (the default) or `1h`, which costs twice as much to write and pays only when replies come more than five minutes apart; a cloud model takes the one igni server names for it. `prompt_caching: false` turns it all off.
- **A rate-limited provider is waited for as long as it asks.** A failed model call is retried after the `Retry-After` (or `retry-after-ms`) it carried, or the wait its error message names, up to 120 seconds.
- **Defaults worth knowing:** `models.default` is `""` (then the group pack's main agent model when it names one, else the first key in `models.registry`; in a Fleet VM, where no config file is read, the model you picked in `/model` is kept in igni's database and used while it is still served), `models.max_context_window` is `200000`, `permissions.mode` is `"default"` with `file_write` and `shell_execute` at `"ask"`, `storage.data_dir` is `~/.igni` (or `~/.ember` on a machine that has not been migrated), `storage.database_url` is unset (per-project SQLite), `air_gapped` is `false`, `api_url` is empty — there is no vendor host baked in, and the paths that need one refuse with the setting's name rather than failing deep inside an HTTP client — and `update_check_ttl` is `86400` seconds, which `0` disables.

## Where to go next

- **[Project context, rules and memory](/docs/core/project-context-and-memory)** — the files igni reads before it answers, and how they merge with these settings.
- **[Permissions and safety](/docs/core/permissions-and-safety)** — the modes that decide what the agent may do, and where they are set.
- **[Your first session](/docs/app/your-first-session)** — where each of these files first appears.
