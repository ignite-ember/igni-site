# igni-core: changes and upgrades

igni-core is the backend, the `igni` command and the decisions service. It shares its version numbers with the igni app: an app release installs the backend at its own version, and refuses to build unless that version of igni-core is already on PyPI. igni-core also releases on its own, without an app release beside it. The app's own changes are in [the app changelog](/docs/app/changelog); the server and the SDKs version on their own cadences.

## Version now

| Package | What it is | Repository | Version now |
|---|---|---|---|
| igni-core | the backend, the `igni` command, the decisions service | `ignite-ember/igni-core` | 1.0.32 |

**The old repository names still work.** `github.com/ignite-ember/igni` redirects to `github.com/ignite-ember/igni-app`.

## What is published, and what this documentation describes

| | Published | Not published |
|---|---|---|
| igni-core | `igni-core` on PyPI, at **1.0.4**, **1.0.5**, **1.0.6**, **1.0.7**, **1.0.8**, **1.0.9**, **1.0.10**, **1.0.14**, **1.0.15**, **1.0.16**, **1.0.17**, **1.0.18**, **1.0.19**, **1.0.20**, **1.0.21**, **1.0.22**, **1.0.23**, **1.0.24**, **1.0.25**, **1.0.26**, **1.0.27**, **1.0.28**, **1.0.29**, **1.0.30**, **1.0.31** and **1.0.32** — the post-split package, whose module is `igni_core` | `igni-cloud` is not on PyPI. `ignite-ember` on PyPI is the alias that installs `igni-core`, but only at **1.0.4**: `pip install ignite-ember` gives you igni-core 1.0.4, not the current release |

**This documentation describes 1.0.32** — the current release, which is the version the rest of these pages are written against. What each release since 1.0.7 changed is below, and these pages include it; the 1.0.31, 1.0.30, 1.0.24, 1.0.21, 1.0.20, 1.0.19, 1.0.18, 1.0.17, 1.0.7 and 1.0.5 pages stay in the version selector.

## igni-core 1.0.4: the package and the module were renamed

The monolith was split. igni's backend and CLI are now the **`igni-core`** distribution, and the module every import uses is **`igni_core`**. The old names are the ones people still have in their scripts:

| | Before | After |
|---|---|---|
| Package on PyPI | `ignite-ember` | `igni-core` (canonical), with `ignite-ember` as an alias |
| Python module | `ember_code` | `igni_core` |
| Command | `ignite-ember`, and `igni` beside it | `igni` — and `ignite-ember` keeps working as an alias of it |
| Cloud layer | inside the monolith | its own package, `igni-cloud` |

The alias package is not a fork. It carries metadata and nothing else, and depends on `igni-core` at the same version:

```bash
pip install 'igni-core[decisions]==1.0.32'   # the backend and the decisions service
```

The alias re-exports every extra `igni-core` has, so `ignite-ember[decisions]` installs the decisions service along with the backend. It is published only at **1.0.4**, though, so `pip install ignite-ember` gives you igni-core 1.0.4. Install `igni-core` directly for the current release.

In 1.0.4 both commands pointed at the same entry point, `igni_core.__main__:main`. **From 1.0.5, `igni-core` installs only `igni`**: a script or shell alias that still calls `ignite-ember` has to call `igni`.

**The cloud layer moved out.** `igni-cloud` is a separate distribution now, found through the `igni.layers` and `igni.storage` entry points: `igni.layers` names `CloudLayer`, and `igni.storage` names `PostgresStorage`. A deployment that used the shared PostgreSQL store installs it explicitly. It is not on PyPI. It shares igni-core's version and pins `igni-core` at that version.

**The decisions service stays in the core**, behind the `decisions` extra: `python -m igni_core.decisions_server`. Leave the extra out on a backend whose `IGNI_DECISIONS_URL` points at a shared one.

### What to change in your own code

| Was | Is now |
|---|---|
| `from ember_code...` | `from igni_core...` |
| `python -m ember_code.backend` | `python -m igni_core.backend` |
| `pip install ignite-ember` | `pip install igni-core` (or leave it: the alias resolves) |
| `ignite-ember -m "..."` | `igni -m "..."` |

**Nothing imports the old package any more, and the old package stays where it was installed.** Upgrading puts the new backend in the same environment; it does not remove what was there.

### The Python version

igni-core requires **Python 3.12 exactly** — `>=3.12,<3.13`. Not a floor. The desktop app ships 3.12 and installs 3.12, and the failure mode on any other version is silent rather than loud.

## Where igni keeps things: `~/.ember` became `~/.igni`

The directory was called `.ember` because the package still was. The new release renames it, once, without losing anything:

| | Before | After |
|---|---|---|
| Home | `~/.ember/` | `~/.igni/` |
| Project | `<project>/.ember/` | `<project>/.igni/` |
| Project instructions | `<project>/ember.md` | `<project>/igni.md` |

The rename is deliberately boring, because the home directory holds `credentials.json` and `client_state.db` — a half-finished rename signs somebody out, and a rename that never happens makes a working install look like a fresh one:

- **Rename, never merge.** If the destination already exists, both are left alone. Two directories with overlapping state is worse than being asked to pick one.
- **Never follow a symlink.** A symlinked `.ember` is left for somebody who knows where it points.
- **It never fails a session.** A migration that cannot run does not stop igni starting; the legacy directory stays and the next run tries again.
- **The fallback is the real guarantee.** Even where the rename never ran, igni reads the legacy directory when the new one is absent. The rename is tidiness; the fallback is correctness.

`ember.md` and `igni.md` are both read, so a project that still has `ember.md` keeps working. A new project gets `igni.md`.

## igni-core 1.0.5

1.0.5 followed 1.0.4, the first post-split release, in the same lockstep with the igni app, so the app installs `igni-core==1.0.5` on first launch and refuses to build unless that version is on PyPI. It carries the backend side of the fixes the end-to-end test campaign turned up against the real backend, server and model, each one held by a test. The window, sign-in and approval changes that shipped in the same lockstep release are in [the app changelog](/docs/app/changelog).

## igni-core 1.0.6

1.0.6 carries the backend half of the desktop app's new sidebar and Files viewer, and of the Local / Cloud switch. The release notes are [docs/releases/v1.0.6.md](https://github.com/ignite-ember/igni-core/blob/main/docs/releases/v1.0.6.md) in igni-core. What a user notices:

- **The sidebar knows what every chat is doing.** Every window is told, as it happens, which chats are running, which wait on the person and which have an approval pending. A chat whose run finished while the person was elsewhere is **unread** until they open it. What the person has seen is kept in the global database, so it follows them across windows, devices and VMs and survives a restart. Chats are listed newest first by their **last message**, and a message sent into a chat moves it to the top before the reply starts.
- **A changed `.mcp.json` takes effect without a restart.** Every `ensure_mcp` call re-reads the `.mcp.json` files, the first one included. A later call reconnects only the servers whose config changed and drops the removed ones. See [Tools, MCP and language servers](/docs/core/tools-mcp-and-language-servers#connecting-an-mcp-server).
- **Images and PDFs can be previewed, and search reaches every chat.** `read_file_bytes` reads a file as bytes (base64, with a media type, up to 10 MiB) inside the same sandbox as `read_file`. `search_all_chats` finds text in every chat of the project, newest chat first, and each hit names its chat. A plugin's category reaches the client, so the marketplace can filter and sort by it.
- **The backend half of the Local / Cloud switch.** A group's signed policy carries a `mode`: `local`, `cloud` or `local_and_cloud` (what a missing or unknown mode means). In `cloud` mode igni does not run on the person's computer and says *"Your organisation runs igni for you in the cloud."* `--account-only` runs a backend that only signs in and syncs the group's policy, for the desktop app in cloud mode. Extension pages reach a cloud VM through the gateway. See [Configuration and precedence](/docs/core/configuration-and-precedence#where-igni-runs-the-group-s-mode).
- **Cancelling a run that waits on an approval ends it.** Its pending approvals are dropped, and answering one later no longer runs the tool. A new message drops the approvals of a paused run too. While a session waits on a person, only someone who may answer the approval may cancel the run or write into the session. Every lane of a workflow can ask for approval.
- **The `gemini` provider works.** Every array in a tool schema gets an `items` field at the Gemini boundary.
- **An unknown `--model` is refused before a session starts**, once, on stderr, with exit code 1, and no failed run is saved. See [Troubleshooting](/docs/core/troubleshooting).
- **The LSP tool sends notifications as notifications** (no id), so `textDocument/didOpen` opens the document and diagnostics come back.
- **A headless run hears the conditions an extension reports**, so an extension's `when:` prompt overrides apply to `igni -m` and `--pipe` too.
- **igni-core and igni-cloud install together again**, at the same version. ripgrep installs from a wheel on Ubuntu 22.04, `igni ext init` runs on a Windows console, and headless output is no longer wrapped at 80 columns.

For integrators: new RPC methods `read_file_bytes`, `search_all_chats`, `list_session_states`, `mark_session_seen` and `report_visualization_verdict`; a new push channel `session_states_changed`; `list_sessions` rows add `unread` and `last_message_at`; new host-model members `host.sessions.states`, `host.sessions.mark_seen()`, the `sessions.states_changed` signal, `host.chat.search_all()` and `host.workspace.read_bytes()`. A database migration adds the `ember_session_reads` table to the global database: a local backend applies it the first time it opens the database, and in the cloud `igni migrate` applies it.

## igni-core 1.0.7

1.0.7 is a small release: igni notices when a message is pleased or displeased with it, and tells every window and every extension. Nothing else changed, and no model-facing text changed. The release notes are [docs/releases/v1.0.7.md](https://github.com/ignite-ember/igni-core/blob/main/docs/releases/v1.0.7.md).

- **When a person sends a chat message, the local Laya decisions model is asked how it feels about igni.** Thanks and praise count as positive; an insult, frustration, or saying igni is wrong or did not do what was asked counts as negative. Only a positive or a negative reading is sent, and only when Laya is at least 60% sure. A neutral message sends nothing.
- **The run never waits for it.** The question is asked in the background. If Laya is not installed, cannot answer or takes longer than a minute, nothing is sent. A message that is empty or longer than 1,200 characters is not asked about.
- **The reading says which turns it is about, and why.** It names the run the message started and the run of igni's last reply before it, and carries Laya's answers to six more questions, each with every label's probability.

Without the `[decisions]` extra, igni works as before and sends no readings. The push channel and the host-model signal are described in [Building extensions](/docs/core/building-extensions#how-a-message-feels-about-igni).

## igni-core 1.0.8: documents, secrets and turns with an end

The release notes are [docs/releases/v1.0.8.md](https://github.com/ignite-ember/igni-core/blob/main/docs/releases/v1.0.8.md).

- **igni reads documents.** The model gets a new tool, `read_document` (registry name `ReadDocument`, which an allow rule names): PDF, Word, Excel, PowerPoint, OpenDocument, RTF, EPUB, saved email, notebooks, Apple Numbers, Pages and Keynote, CSV and TSV, inside the project. A document a message attaches reaches every model as its text. See [Tools, MCP servers and language servers](/docs/core/tools-mcp-and-language-servers#there-is-no-read-tool).
- **One list says what a secret is.** Keys, `.env` files, vaults, keychains, cookie stores and shell history. In Bypass a read-only shell line runs without going to Laya, a read of a secret is put to the person (and refused when nobody answers), and when Laya cannot judge, the rules alone decide and the process says so once. The read-only allow-list gains printing-only `sed` and `file`. See [Permissions and safety](/docs/core/permissions-and-safety#the-pipeline).
- **A turn has limits.** The `limits` block: `max_tool_calls` (40), `max_turn_seconds`, `max_turn_tokens`, `detect_loops`. The main agent and every sub-agent share one budget. See [Configuration](/docs/core/configuration-and-precedence#what-one-turn-may-spend).
- **A scheduled run is a chat of its own**, titled with the task's name and fire time; an approval it waits on gives up after `scheduler.approval_wait_hours` (24), a task keeps its last `scheduler.keep_runs` (30) runs, each task has a run mode (Ask, Auto or Strict) only the person sets, and `at 9am` keeps its clock time. In the cloud a due run waits for the VM's sign-in. See [Scheduled tasks](/docs/core/hooks-workflows-and-scheduled-tasks#scheduled-tasks).
- **The window has an interactive terminal**, the person's login shell, which an organisation can turn off with `permissions.allow_terminal: false`.
- **The host schema is 1.13.1**: every field and method parameter carries a description; no member was added or reshaped.
- **Also:** a message sent while a turn works is read after it; a cancel stops every run of the session; `/clear` and `/fork` end a turn paused in the chat they leave; a reasoning model's thinking streams as it arrives; `update_user_memory` keeps every memory of one call; a workflow agent's `agent_completed` carries its `result`; an approval waiting on the person survives a restart; orphaned decisions services stop with their parent.

For integrators: new RPC methods `get_scheduled_task_runs`, `set_scheduled_task_mode` (window-only), `set_time_zone`, `terminal_open`, `terminal_input`, `terminal_resize` and `terminal_close`; new push channels `terminal_output` and `terminal_exited`; `ScheduledTask` gains `series_id`, `permission_mode`, `time_zone` and `due_at`, and `ScheduledRun` is new.

## igni-core 1.0.9: a sign-in takes effect at once

The release notes are [docs/releases/v1.0.9.md](https://github.com/ignite-ember/igni-core/blob/main/docs/releases/v1.0.9.md).

- **After a sign-in, the server's models are there**, in every open window, without a restart; group policy is fetched at sign-in and polled from then on. A cloud workspace takes its credential when it arrives, and every renewal swaps the token in place. An empty model list says why.
- **The decision model downloads less.** Install and the first local run fetch Laya's `typed-decisions` and `english` checkpoints, about 1.6 GB; `multilingual` (614 MB) follows in the background the first time a non-English decision needs it. Air-gapped, nothing is downloaded.
- **A model that can see opens image files itself.** `read_document` reads PNG, JPEG, GIF and WebP (up to 5 MB and 8000 px a side) when the model is listed `multimodal` by igni server. For a text-only model, nothing changed.
- **An app's igni uses its group's extensions**, now that igni server 0.11.0 puts an app in a group.
- **Fix:** cancelling while a sub-agent waits for an answer ends its question.

## igni-core 1.0.10: each chat its own terminals

The release notes are [docs/releases/v1.0.10.md](https://github.com/ignite-ember/igni-core/blob/main/docs/releases/v1.0.10.md).

- **A terminal belongs to its chat.** It opens in the chat's folder (in a cloud workspace, the folder in the VM), keeps running while the window shows another chat or reconnects, and coming back replays up to 256 KiB of its recent output. At most 8 per chat and 64 in all; opening and ending are audited, without contents.
- **Each chat remembers its workspace**: the open files, the file being viewed, the folder in the file tree and the terminal tab shown.

For integrators: new RPC methods `terminal_list` and `terminal_attach`; the window model gains `workspace` per chat, and the host object `host.ui.workspace` with the `workspace_changed` signal.

## igni-core 1.0.14: the cloud workspace keeps its models and its sign-in

The release notes are [docs/releases/v1.0.14.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.14.md).

- **The files panel follows the project.** A file or folder made anywhere shows within a second or two (`files_changed`), and an empty folder is listed.
- **A cloud VM asks igni server for decisions.** It starts no decisions service of its own; Bypass's last check goes to igni server's relay, `{api_url}/v1/decisions`, and a server running none leaves the rules alone, remembered for up to five minutes.
- **The first message after a VM starts waits up to 15 seconds for the models**, the model the person picks is kept in the workspace's database, and a sign-in igni server did not answer is tried again after 5, 15, 30, 60 and 120 seconds.
- **A change to a person's group reaches igni at once:** igni server's `policy` event fetches the group pack the moment it arrives.
- **A sub-agent that was cancelled or stayed paused is a failed spawn**, and a sub-agent's call the policy confirmed is audited as the policy's, with its mode.

For integrators: the `files_changed` push channel, and `complete_files` returns `directories` for an empty query.

## igni-core 1.0.15: replies as long as the model allows

The release notes are [docs/releases/v1.0.15.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.15.md).

- **Cloud replies were cut off at 8,192 tokens.** The `max_output_tokens` igni server's catalogue lists now becomes the model's `max_tokens`. An entry with neither takes its family's maximum from a table of model-name prefixes; an explicit `max_tokens` still wins.

## igni-core 1.0.16: the group's main agent

The release notes are [docs/releases/v1.0.16.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.16.md).

- **A group pack may ship the main agent.** One agent entry flagged as the main one replaces the main agent's prompt (extensions' edits still land on it), names its default model when the person chose none, and lists the only specialists it keeps. See [Agents and orchestration](/docs/core/agents-and-orchestration#what-ships).
- **Workflows run on the Node.js the desktop app hands over** in `IGNI_NODE`, else `node` from `PATH`; with neither, a run is refused with a message that says Node.js is missing.
- **Teams:** a retried model stream starts from an empty reply (no more "Invalid signature in thinking block"), a team member whose run failed is reported as a failed spawn, a `broadcast` team answers with every member, and `switch_model` waits for a cloud VM's model list.

## igni-core 1.0.17: team approvals

The release notes are [docs/releases/v1.0.17.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.17.md).

- **One pause, one request.** Every question of a team member's pause reaches the person in one approval request.
- **A mode change settles what waits.** Switching to a looser mode (Auto, say) settles every sub-agent approval already waiting: what the new mode allows is confirmed, and every window is told. What it refuses or would still ask about stays.
- **The turn's clock stops while an approval waits**, so the time the person takes does not count against `limits.max_turn_seconds`.
- **A spawn that is cut off** closes its card with an error and a reason the person can read.

## igni-core 1.0.18: limits the server reports, workflows that name their agent

The release notes are [docs/releases/v1.0.18.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.18.md).

- **A model's output limit is the one igni server reports.** The table of limits by model name that 1.0.15 added is gone. A model is built with its entry's `max_tokens`, which for a cloud model is the server's `max_output_tokens`. With none, an OpenAI-compatible or Gemini request sends no limit; an `anthropic` entry gets 8,192, which the Messages API requires, and igni logs once per model that the connection should set the real one.
- **A retry waits as long as the provider asked**: a `Retry-After` or `retry-after-ms` header, or a wait the error message names, up to 120 seconds.
- **Workflows:** `agent(prompt, opts)` takes `agent` (run a pool agent directly), `schema` (native structured output, checked) and `context` (`'fresh'` or `'shared'`). A workflow the session's group ships is listed and can be run. See [Hooks, workflows and scheduled tasks](/docs/core/hooks-workflows-and-scheduled-tasks#workflows).
- **`mcp_servers: none`** gives an agent no MCP server; an empty list still means every server.
- **Auto mode:** `read_document` reads a file outside the project, `tree` runs unasked, and switching to Auto continues the main agent's waiting run too, not only its sub-agents'. A spawn's clock stays stopped until its last overlapping approval ends.
- **Spawns and teams keep what they wrote**: a paused spawn or team answers with everything it streamed, a spawn continued after a restart keeps what it did before its pause and its card, a spawn cut off while continuing answers with what it had written, and a `tasks` team member whose provider refused the request is reported, not dropped.
- **Cloud workspaces:** a VM's secrets reach its agents' shell commands as environment variables and never their output (`[secret:NAME]`); a group pack that failed to load is loaded again on the next look.
- **The decisions service:** `--workers N` (`IGNI_DECISIONS_WORKERS`) and `--approvals-only` (`IGNI_DECISIONS_APPROVALS_ONLY`); the audit log records Laya's part in each call the Bypass guard judged (`details.guard`).
- **The host schema is 1.14.0.** The members added from 1.0.5 to 1.0.10 while it stayed 1.13.x are now named by a minor version; none was changed or removed.
- **Workspace trust:** a trusted folder stays trusted when macOS opens it in another case, and two processes trusting folders at once both keep their answer.

**Upgrading.** A model with no output limit from anywhere changes: an OpenAI-compatible or Gemini model with no `max_tokens` and no `max_output_tokens` from igni server now sends no limit, and an `anthropic` one sends 8,192 where 1.0.15 to 1.0.17 used the family table. Set `max_tokens` on the registry entry, or the connection's limit on igni server, to choose it.

## igni-core 1.0.19: the conversation from the prompt cache, telemetry to your own collector

The release notes are [docs/releases/v1.0.19.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.19.md).

- **Claude reads each turn's conversation from its prompt cache,** not only the system prompt and the tool list. An `anthropic` model also marks the conversation with `cache_control`: its last block, where each request writes it, and the block the request before ended on, where it reads it back. In a five-turn coding session replayed against Anthropic's documented caching rules, the share of the prompt read from the cache goes from 47% to 88%. Sub-agents, teams and workflows get the same; nothing the model reads changes.
- **`prompt_cache_ttl: 1h`** keeps a cached prompt for an hour instead of five minutes; it costs twice as much to write. A cloud model takes the TTL igni server names for it. `prompt_caching: false` still turns all of it off.
- **A sub-agent names its MCP servers in the same order every time**, by name, so a reconnect or a restart no longer changes its system prompt and loses the cache.
- **`igni.llm.tokens` has `cache_read` and `cache_write` directions** beside `input` and `output`, each the provider's own figure.
- **igni's logs, its decisions service, its window and its extensions reach your OpenTelemetry collector**, and only the one an administrator names; with none, nothing is exported. Logs go INFO and up, redacted. The decisions service traces each `/v1/predict` and `/v1/decide` call and has seven metrics of its own. The igni app's window hands igni its spans with the new window-only RPC `telemetry_export`, and its messages carry a `traceparent` igni continues. An extension's process is given igni's collector as the `OTEL_*` variables, and an MCP tool call's `_meta` carries the run's `traceparent`. See [OpenTelemetry, to your own collector only](/docs/core/configuration-and-precedence#opentelemetry-to-your-own-collector-only).
- **Each igni process is its own instance:** `service.instance.id` is a random id per process instead of the host's name, and every process reports `service.namespace` `igni`.
- **A group policy's collector applies without a restart**: the export starts, switches or stops when a new pack lands.

For integrators: `user_message`, `command`, `hitl_response_batch` and `rpc_request` take an optional `traceparent`, `status_update` carries `telemetry.enabled`, and the RPC `telemetry_export` takes OTLP/JSON spans from igni's own window. The host schema is still 1.14.0.

**Upgrading.** An `anthropic` model writes the conversation to the prompt cache: cache writes cost more than plain input, and the reads they buy cost far less; `prompt_caching: false` on the registry entry turns caching off as before. With a collector set, igni's INFO-and-up log records, redacted, go to it too.

## igni-core 1.0.20: a long chat reads a fraction of what it read

The release notes are [docs/releases/v1.0.20.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.20.md).

- **A tool call the person refuses is counted `denied`.** It never runs, so it made no tool span and `igni.tool.calls` never counted it; the dashboards' denial panels stayed empty. It is now counted with `igni.outcome=denied` and its permission decision, and traced as a tool span with the same attributes. See [OpenTelemetry, to your own collector only](/docs/core/configuration-and-precedence#opentelemetry-to-your-own-collector-only).
- **Writing the usage ledger and reading the session's name read only the session's row,** not every run the chat has stored, each with the whole prompt it was asked with. In a 100-turn chat that was about 5.7 MB per read; on a cloud VM, where the session lives in the organisation's PostgreSQL, the guest received 2.8 GiB in 30 minutes of a long chat.
- **A finished run is stored without the system prompt.** A completed or cancelled run is stored with a placeholder that keeps the prompt's length and drops its text. The model is shown exactly what it was shown before: the history leaves stored system messages out, and a run that can still be continued (paused on an approval, still running, or ended in an error) keeps its prompt. The `/ctx` estimate and a reloaded chat's per-turn sizes read the length off the placeholder and show the same numbers.
- **The session list counts runs instead of reading them.** `run_count` is counted in the database, the same number; in the cloud only the scope's own runs are counted.
- **`count_context_tokens` uses the size kept from the last answer**: the last measured answer's count plus what came after it, kept as each run is written. The chat is read only when nothing is kept, once. The count, the status bar, `/ctx` and the auto-compaction threshold see the same numbers as before.
- Replayed for 100 turns against PostgreSQL, with the app's `list_sessions` and `count_context_tokens` after every run, the database sends 30.5 MB instead of 869.5 MB. At turn 100 a turn reads 0.57 MB instead of 5.7 MB, `list_sessions` 14 KB instead of 5.75 MB, and `count_context_tokens` nothing instead of 5.75 MB.

For integrators: the wire, the RPC and the host schema are unchanged; the host schema is still 1.14.0, and `list_sessions` still returns `run_count`. A completed or cancelled run is stored with a placeholder system message (same id, no text, its length in `provider_data`).

**Upgrading.** Nothing to migrate: runs stored before keep their prompt and read as before, and new runs are stored slim.

## igni-core 1.0.21: a turn reads only what changed, and a refusal says why

The release notes are [docs/releases/v1.0.21.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.21.md).

- **A chat's runs are kept between turns in the cloud.** Every turn used to read every run of the chat from the organisation's PostgreSQL to build the history the model is shown. The rows are now kept in the backend's memory with each row's version (PostgreSQL's `xmin`); each later turn fetches the chat's list of run ids and versions and then only the runs that are new or changed. Any write to a run, from this backend or anything else, changes its version, and a deleted run drops out of the list, so nothing written elsewhere is missed. The model is shown byte-identical requests. One cache per process holds the 16 chats read most recently and at most 64 MiB of run text; the desktop's SQLite is read as before.
- Replayed for 100 turns against PostgreSQL, with the app's `list_sessions` and `count_context_tokens` after every run, the database sends 6.1 MB instead of 30.5 MB. At turn 100 a turn reads 67 KB instead of 560 KB, and `get_chat_history` 24 KB instead of 522 KB.
- **A PII refusal says what it found and where, and lets example names pass.** A message refused by `guardrails.pii_detection` said only "Potential PII detected in input". It now names each kind and place ("an email address on line 4, columns 9–30"), never the value. Addresses at `example`, `example.com/.net/.org`, `.test`, `.invalid` and `.localhost` (RFC 2606, RFC 6761) and the fictional 555-01XX numbers pass, so a seed script's `admin@acme.example` is sent. The refusal still never reaches the model. See [PII refusals](/docs/core/permissions-and-safety#pii-refusals).
- **A cancel withdraws the run's approvals everywhere.** Every window, and every program, gets a `requirement_resolved` for each approval the cancel drops, so no dialog stays open. A question a sub-agent or a safety check still waits on is refused at the cancel, so a run started right after it never relays it as its own. The run's tasks are cancelled before that question is refused, so the run cannot carry on past it and end without "Run cancelled". An answer to an approval no longer waiting is refused with the code `unknown_requirement`.
- **A model switch made before the model list arrived says so.** On a cloud VM the models come with the VM's sign-in, which after a restart can take longer than `switch_model`'s 15-second wait. The switch said "Unknown model" against an empty list; it now fails with the RPC code `not_ready` and "the model list has not arrived from igni server yet; try again shortly", with nothing switched. igni-client asks again by itself for up to a minute.

For integrators: `run_error` carries `code` (`pii_detected`, `prompt_injection`, `input_not_allowed`; empty for every other failure) and, for `pii_detected`, `findings`, one `{kind, where, start, end, line, column}` per finding, never the value. `error` has a new field, `code` (`unknown_requirement`, or empty). The RPC has a new error code, `not_ready`: nothing changed, and the same call made again shortly works. All of it is additive. The host schema is still 1.14.0, and nothing the model is shown changes.

**Upgrading.** Nothing to migrate. A message that names an address at a reserved domain (`example.com`, `.test`, …) is no longer refused as PII.

## igni-core 1.0.22: approvals by the app's policy, a workflow run read back from any point

The release notes are [docs/releases/v1.0.22.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.22.md). The igni app 1.0.22 installs this release.

- **An app's or a space's VM approves its own tool calls by the policy its org admin sets on the app in igni server** (customer request D-FR2). The signed pack's `approvals` claim is `sandbox` (the VM's sessions start in Auto: every call runs with no client, and the Bypass guard's rules and Laya still stop a dangerous one), `rules` (Strict: the rules decide, nothing waits) or absent/`ask` (as before). The organisation's limits still clamp it: a group with `allow_bypass: false` keeps the VM in Ask. A call the guard stops under a policy waits five minutes for a client, then is declined with the guard's existing text. A claim igni cannot read means ask.
- **`run_workflow` takes `approvals`** (`ask`, `rules`, `sandbox`): the run's agent calls are decided in that policy instead of the session's mode, and the guard still runs. A run is at most as permissive as its VM's policy and the organisation's limits; a looser one is refused before the run starts. Every tool call decided under a policy names it in its audit entry.
- **A workflow run can be read back, and followed from any point** (customer request D-FR1). Three new RPCs on the session: `get_workflow_run` (the run as far as it has gone: state, current phase, every phase and `agent()` call, the `log()` lines, the result or error, and `last_seq`), `list_workflow_runs` and `list_workflow_events(workflow_run_id, since)`. Every `workflow_event` carries `run_seq`, its place in the run with no gaps or repeats, so a late client reads the run and then takes only the pushes past `last_seq`, and a reconnecting one reads the events after the last it saw. A run's pushes go to the session that started it, so a window that opened another chat no longer loses them. A session keeps its last 50 runs and a run its first 2000 `log` lines; a run whose igni restarted before it ended reads as `interrupted`.
- **A workflow `agent()` call the provider refuses fails with the provider's reason** (customer report D-B3): `schema refused by the provider: <reason>` or `agent call failed: <reason>`, instead of "the answer is not JSON". A Claude `schema` with an object that lacks `"additionalProperties": false` is refused before the call, naming each such object by its JSON Pointer; the schema is not rewritten. OpenAI-style connections are unchanged.
- **A session's tokens are no longer lost in the cloud.** The merge that keeps a run's tokens read the stored row with an id scoped twice, did not find it, and a write carrying an older ledger dropped the runs a newer one had counted.

For integrators: `run_workflow` has a new optional argument, `approvals`; `get_workflow_run`, `list_workflow_runs` and `list_workflow_events` are new; every `workflow_event` record carries `run_seq`; the signed pack has a new optional claim, `approvals`, which igni server 0.15.0 writes. Old clients call what they called before. The host schema and storage are unchanged, and nothing the model is shown changes.

**Upgrading.** A workflow whose Claude `schema` has an object without `"additionalProperties": false` is now refused before the call: add the key to each object. Sandbox approvals take effect only when igni server 0.15.0 signs an `approvals` policy into the VM's pack; with an older server every VM asks, as before.

## igni-core 1.0.23: a VM-credential renewal holds the busy flag

The release notes are [docs/releases/v1.0.23.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.23.md). A patch release for igni in a Fleet VM; the desktop app stays on 1.0.22, and nothing changes for it.

- **Every VM-credential exchange holds the `vm-credential` busy lease** from sending the exchange until the new credential and its directory are on disk, and lets go when it ends, a failed exchange included. Fleet 0.1.17's node agent refuses a suspend or pause while igni's status `busy` list names such a holder. Only the first exchange held it: the timed renewal and the renewal after a restore did not, so a pause between the exchange and the write lost the rotated credential, and the VM needed a new sign-in or a re-issued credential.

For integrators: the activity status's `busy` list names `vm-credential` during every renewal and sign-in exchange, not only the first one. The wire, the RPC, the host schema and storage are unchanged, and nothing the model is shown changes.

**Upgrading.** Nothing to migrate. In a Fleet VM, pair it with Fleet 0.1.17, whose node agent honours the flag, and igni server 0.15.0.

## igni-core 1.0.24: an app's approvals policy on a fresh VM, and the organisation's limits without a restart

The release notes are [docs/releases/v1.0.24.md](https://github.com/ignite-ember/igni-core/blob/v1.0.24/docs/releases/v1.0.24.md). A patch release for igni in a Fleet VM; the desktop app stays on 1.0.22, and nothing changes for it.

- **The policy and the limits in effect are those of the latest pack that verifies**, read when a session starts, when a workflow run asks for its own policy, and after every pack check (a 304 included). igni in a fresh app VM loaded its settings before the VM's token existed, so the pack was ignored and every session asked until igni was restarted, which was every cold boot. Now the next session after the token comes starts in the pack's mode, without a restart.
- **A settings load that never read the pack no longer clears the VM's policy.** Every load overwrote it, so a call the app's policy decided was audited without its `approvals: sandbox, app <id>`, a guard stop under the app's policy could wait for ever instead of five minutes, and a run's `approvals="sandbox"` was refused as looser than `ask` while sessions ran in Auto.
- **A refreshed pack reaches a running igni**: a changed policy reaches new sessions and runs, and the organisation's limits (`allow_bypass: false`, the mode floor) clamp new sessions, a run's own policy, mode switches and every tool call of the sessions already running. A pack that does not verify, or cannot be read, is no policy: the VM asks.

For integrators: a call decided by the app's policy carries `approvals: "sandbox, app <id>"` in the audit log, as 1.0.22 designed; a run's `approvals` is checked against the policy and limits of the latest verified pack, not as igni started. The wire, the RPC, the host schema and storage are unchanged, and nothing the model is shown changes.

**Upgrading.** Nothing to migrate. In a Fleet VM, pair it with Fleet 0.1.17 and igni server 0.15.0.

## igni-core 1.0.25 to 1.0.29

Their release notes are in igni-core's [docs/releases/](https://github.com/ignite-ember/igni-core/tree/v1.0.30/docs/releases):

- **1.0.25–1.0.28:** fixes for igni in a Fleet VM and the group policy's poll.
- **1.0.29:** an extension asks the model in use for text (`host.models.complete`, host schema 1.15.0), and a plugin's agent needs a git worktree only when it can change files.

## igni-core 1.0.30: commands that are not root, MCP over HTTP, schedules a program makes

The release notes are [docs/releases/v1.0.30.md](https://github.com/ignite-ember/igni-core/blob/v1.0.30/docs/releases/v1.0.30.md).

- **In a Fleet VM, commands run as an unprivileged user.** With Fleet 0.2.0's image (`IGNI_AGENT_USER=igni-agent`), every command igni starts runs as that user. There is no `sudo`, and packages are installed through the image's helper. igni and its settings, credentials, token and policy stay root's. See [Tools](/docs/core/tools-mcp-and-language-servers#there-is-no-read-tool).
- **MCP over streamable HTTP**, with `headers` (`${secret:NAME}`, `${env:NAME}`), a session's own headers for a person's token, and OAuth client credentials. See [Connecting an MCP server](/docs/core/tools-mcp-and-language-servers#connecting-an-mcp-server).
- **Scheduled tasks a program makes:** create, update and delete over RPC; five-field cron; a task that starts a workflow; and retries. See [Scheduled tasks](/docs/core/hooks-workflows-and-scheduled-tasks#scheduled-tasks).
- **Workflows:**
  - a run is tried again from the top (`retry_workflow_run`), and `agent()` takes `retries`;
  - `tool(name, args)` calls one tool without a model turn;
  - resuming from the middle is not offered.
- **Secrets a run names:** a scheduled task's or workflow run's `secrets` limits what its shell commands get.
- **Edit a paused call before allowing it** (`editable`, `edited_args`, `edit_refused`). See [A run waiting on an approval](/docs/core/permissions-and-safety#a-run-waiting-on-an-approval).
- **A session's mode over the API** (`get_permission_mode`, `set_permission_mode`), within the modes an app allows its users.

For integrators: host schema 1.18.0; new RPCs and the error codes `edit_refused` and `mode_refused`; migrations `a5c3e8f1b6d2` and `b7d1f4a9c2e8`. Nothing the model is shown changes.

**Upgrading.** The migrations run on start. In a Fleet VM, pair it with Fleet 0.2.0 and igni server 0.19.0.

## igni-core 1.0.31: a project's code and files get the person's rights

The release notes are [docs/releases/v1.0.31.md](https://github.com/ignite-ember/igni-core/blob/v1.0.31/docs/releases/v1.0.31.md).

- **In a Fleet VM, a project's own tools run as the unprivileged user.** A project's `.igni/tools`, its plugins' tools and a plugin the person installed are imported and run by a worker of that user; igni registers proxies with the same names, descriptions, schemas and flags, and a call returns the same result or error. The organisation's tools and root's own `~/.igni/tools` still load in igni's process.
- **Eval setup runs as that user too:** a suite's `setup_module` hook and its fixture copy run in a short process of the user, in a work folder that is the user's.
- **igni's own file tools and readers open files with the user's rights:** edit, write, notebook and document tools, the file preview, and the instruction, settings, skills, hooks, MCP and agent files igni reads or writes. A link in the project no longer reaches igni's token, credentials or policy. The agent's memory folder stays igni's; a failed switch refuses the operation.
- **An organisation's database takes only its own producers:** `CONNECT` and `TEMPORARY` are revoked from `PUBLIC` and granted to the admin and that organisation's producer roles, each holding at most 64 connections.
- **The VM's profile opens the terminal and the files.** The signed pack carries them; when either is off, igni refuses it for every client, closes open terminals and tells clients with `workspace_access_changed`. `get_workspace_access` answers what is open now.
- **Run a stored scheduled task now:** `run_scheduled_task` adds one occurrence, due now, with the task's workflow, input, named secrets and mode; extensions get it as `host.scheduler.run`. See [Scheduled tasks](/docs/core/hooks-workflows-and-scheduled-tasks#scheduled-tasks).

For integrators: host schema 1.19.0; the RPCs `run_scheduled_task` and `get_workspace_access`, and the event `workspace_access_changed`. Nothing changes on a person's own computer, and nothing the model is shown changes.

**Upgrading.** In a Fleet VM, pair it with Fleet 0.2.1 (whose image carries 1.0.31) and igni server 0.20.0, which sends the profile's terminal and files.

## igni-core 1.0.32: an ask decided on a phone, and a person's further spaces

The release notes are [docs/releases/v1.0.32.md](https://github.com/ignite-ember/igni-core/blob/v1.0.32/docs/releases/v1.0.32.md).

- **An ask carries a risk tier**, and an approval holds only for the exact call it approved: a call whose arguments changed after the answer is refused.
- **An ask can be decided in DocChain, a phone included**, where the group's pack names a project. From the tier the pack names, only a decision signed on the phone allows the call, and igni checks the signature itself. See [Asks decided on a phone](/docs/core/permissions-and-safety#asks-decided-on-a-phone).
- **An ask can expire:** it is declined once its tier rule's time has passed.
- **Unattended runs can wait for the phone** instead of being refused, where the pack turns that on.
- **A person's further cloud space runs as its person:** with their session, group, secrets and git credentials, and its own volume, chats and workspace. Its status names the space. A person's cloud VM also names its person, so its windows no longer show them as signed out.
- **An extension's page can name an icon.** The extension contract is 1.1; see [the manifest](/docs/core/building-extensions#the-manifest).
- **Fixes:** a chat renamed while its first reply streams keeps the name; a chat picked again after `/clear` resumes in its own runtime; leaving a chat ends the stream of the turn it left waiting; and a call Bypass's last check put to a person, who allowed it, is audited as the person's.

For integrators: an approval request adds `tier`, `signed_from_tier`, `expires_at`, `action_digest`, `nonce` and `policy_etag`; an `error` may carry the code `signature_required`; and the status adds `cloud_space`. The host schema stays at 1.19.0.

**Upgrading.** igni adds columns and tables for asks to its database at its first start (five migrations). Phone decisions and further spaces need igni server 0.21.0; without it, igni works as 1.0.31 did. In a Fleet VM, pair it with Fleet 0.2.3, whose image carries 1.0.32.

## Coming from Claude Code

igni reads Claude Code's files as they are, with no configuration: `CLAUDE.md`, `.claude/agents/`, `.claude/skills/`, `.claude/settings.json` and `.mcp.json`. Agent files, skills, MCP configuration and hooks use the same formats, and a plugin built for Claude Code works in igni unchanged.

What differs is who does the work. Claude Code spawns sub-agents by hand, one level deep. igni has an Orchestrator that assembles a team for each task, picks the agents and the team mode — `route`, `coordinate`, `broadcast` or `tasks` — and lets any agent spawn a sub-team. You describe the task; you do not choose the agents.

See [Agents and orchestration](/docs/core/agents-and-orchestration).

## Where to go next

- **[Installing igni](/docs/app/installing-igni)** — the install commands, per platform.
- **[Your first session](/docs/app/your-first-session)** — one run, from an empty terminal to a finished task.
- **[The app changelog](/docs/app/changelog)** — the desktop app and web client's own changes.
- **[The server changelog](/docs/server/changelog)** — the API, portal and migrations.
