Every agent in igni acts on your machine through a toolkit: a fixed set of built-in functions, plus whatever you add yourself as a Python file or connect as an MCP server. This page enumerates what ships, explains the one surprising omission (there is no general file-reading tool), and shows the config needed to extend the set. You need it if you are wiring up an MCP server, writing a custom tool, or trying to work out why the model called `run_shell_command` to read a file.

## The built-in catalog

Built-ins live in a single catalog — one `ToolSpec` subclass per tool, assembled in `ToolSpecCatalog.default()`. There are nine:

| Registry name | Functions the model sees | Notes |
|---|---|---|
| `Write` | `save_file` | agno's `FileTools` with every other function switched off |
| `Edit` | `edit_file`, `edit_file_replace_all`, `create_file` | |
| `Bash` (alias `BashOutput`) | `run_shell_command`, `read_process_output`, `await_process`, `watch_process`, `stop_process`, `list_processes` | |
| `WebSearch` | `web_search`, `search_news` | DuckDuckGo; its dependency comes with igni-core |
| `WebFetch` | `fetch_url`, `fetch_json` | TLS verification is never disabled |
| `Schedule` | `schedule_task`, `list_scheduled_tasks`, `cancel_scheduled_task` | never gated on confirmation |
| `NotebookEdit` | `notebook_read`, `notebook_read_cell`, `notebook_edit_cell`, `notebook_add_cell`, `notebook_remove_cell` | |
| `Visualize` | `visualize` | one-way UI payload; not requestable by ad-hoc agents |
| `ReadDocument` | `read_document` | reads a PDF, Office, OpenDocument, RTF, EPUB, email, notebook, iWork preview, CSV or TSV file as text; sends plain text back to the shell |

The main agent does not get all nine. Its core list is `Write`, `Edit`, `Bash`, `Schedule`, `NotebookEdit`, `ReadDocument`. `WebSearch` and `WebFetch` are appended only when the matching permission is not `deny` and the import succeeds.

On top of that the session attaches toolkits the registry never sees, in this order: `Orchestrate` (`spawn_agent`, `spawn_team`, plus `create_agent` when `orchestration.generate_ephemeral` is on), optional reasoning tools, loop control (`loop_start`/`loop_stop`/`loop_status`/`loop_resume`/`loop_set_total` plus five `loop_progress_*` functions), `todo_write`, `enter_plan_mode`/`exit_plan_mode`, `slash_command`, LSP, monitors, connected MCP clients, and finally your custom tools.

Two families are conditional: the LSP toolkit appears only when at least one language server is configured, and the monitors toolkit only when at least one monitor is. `Orchestrate` is a reserved name the registry skips silently — the agent builder attaches it. You may name it in an agent definition's `tools:` list, but declaring does not grant: the builder decides.

CodeIndex and Artifacts are not built in any more. Their tools — CodeIndex's `codeindex_cypher`, Artifacts' document tools — come from their extensions over MCP, and only while the extension is switched on for you. See [CodeIndex](/docs/codeindex) and [Building extensions](/docs/core/building-extensions).

## There is no Read tool

This is deliberate and it is load-bearing. The `Write` spec constructs agno's `FileTools` with `enable_read_file=False`, `enable_list_files=False`, `enable_search_files=False`, `enable_search_content=False`, `enable_read_file_chunk=False` and `enable_replace_file_chunk=False` — only `save_file` survives. Two kinds of reader remain: `notebook_read` / `notebook_read_cell`, which parse `.ipynb`, and `read_document`, for the formats `cat` cannot show: PDF, Word, Excel (`.xlsx`, `.xlsm`, `.xls`), PowerPoint, OpenDocument, RTF, EPUB, saved email, notebooks, Apple Numbers/Pages/Keynote (their preview PDF), and CSV/TSV as a table. It takes a `path` and an optional `part` (`"21-40"`, `"21-"`, `"Sales!501-"`), stops at 100,000 characters, and says which part to read next. When the model in use can see images, it also opens PNG, JPEG, GIF and WebP files (up to 5 MB and 8000 px a side) and shows the model the image. It reads files inside the project; in Auto (`bypassPermissions`) it reads outside it too. A private key, a credential store or igni's own settings is refused in every mode. A plain-text file is sent back to the shell.

Ordinary files are read through the shell: `cat path`, `sed -n '10,40p' path`, `rg pattern`. ripgrep is a hard dependency of the package, so `rg` is there. The permission schema states the consequence outright — the `file_read` category is left unmapped to any function, because igni has no read tool and pointing the category at the shell would silently govern writes too.

A document attached to a message (a PDF, Word, Excel, PowerPoint, CSV or TSV file) reaches every model as its text, read with the same readers and caps as `read_document`.

The flag that will bite you is `--strict`. It selects `dontAsk`, which denies anything no allow rule names, and since reads go through `run_shell_command`, that denies reads too. Pair it with explicit `permissions.allow` entries. `--read-only` is the safe-reads shortcut: read-only shell commands run, everything else is refused. (Your own hooks run on a separate path that no permission gates; `--strict` makes your group's hooks ask first.)

**Secrets in the cloud.** In a Fleet VM, igni asks igni server for the secrets it holds for that VM, merged (`GET /v1/me/secrets`, with every group pack look) and keeps them in memory only. The agent's shell commands get them as environment variables; igni's own environment never holds them, so MCP servers, language servers and hooks do not inherit them. Every tool result and every line a command prints has each value of four characters or more replaced by `[secret:NAME]` before the model, hooks or logs see it. A person's own computer never asks. Masking catches a value printed as it is, not one an agent transforms. A scheduled task or a workflow run may name the only secrets its commands get (see [Workflows](/docs/core/hooks-workflows-and-scheduled-tasks#workflows)).

**Who runs commands in the cloud.** In a Fleet VM (Fleet 0.2.0 or later, whose image names `IGNI_AGENT_USER=igni-agent`), igni stays root, but every command it starts runs as that unprivileged user, with its uid, groups, home and PATH. That covers the shell tool, the terminal, background processes, workflow runtimes, hooks, MCP stdio servers, language servers and `git`.

- **No `sudo`.** A system package is installed through the image's package helper (`apt-get install` works; apt options and `.deb` files are refused).
- **What stays out of reach:** igni's settings, credentials, token and policy stay root's, so a command a person approves cannot change them.
- **Files:** what an agent writes in `/workspace` is the agent user's.
- **A project's own code and links (1.0.31):** a project's `.igni/tools`, its plugins' tools and a plugin the person installed run in a worker of the agent user, behind proxies with the same names and schemas; a suite's eval setup runs in a short process of that user; and igni's own file tools, file preview and the instruction and settings files it reads open files with the user's rights, so a link in the project cannot reach igni's secrets. The organisation's tools and root's `~/.igni/tools` still load in igni's process.
- **Terminal and files (1.0.31):** the VM's profile on igni server says whether people get a terminal and the project's files; igni refuses them for every client when off. The agent's own tools are not affected.
- **Outside Fleet's image:** on a person's own computer nothing changes.

`run_shell_command` takes one string, executed via `/bin/sh -c`, so pipes, redirection, `&&`, globs and builtins all work. Pass a single string, not an argv list — a list is tolerated, but it is simply joined with spaces before execution, which is not what argv semantics would give you. Defaults: `timeout=7` seconds, `background=False`, `tail=100`. A foreground command that exceeds the timeout is **automatically backgrounded** and its PID returned rather than killed. `await_process` defaults to 3600 seconds and is clamped to 24 hours.

Editing is string replacement. `edit_file` requires `old_string` to appear exactly once and errors with the occurrence count otherwise, pointing you at `edit_file_replace_all`. Every successful write fires a notifier, which becomes a `file_edited` push notification to the attached client.

A default worth knowing elsewhere: `fetch_url(max_length=10000)`.

## Writing your own tool

Drop a Python file in `~/.igni/tools/` (global) or `<project>/.igni/tools/` (project). Each file becomes one toolkit named `custom_<stem>`; every agno `@tool`-decorated function in it is registered.

```python
# <project>/.igni/tools/docker.py
from agno.tools import tool

@tool(description="Start the project's containers")
def docker_up() -> str:
    return "up"

@tool(description="Stop the project's containers")
def docker_down() -> str:
    return "down"
```

Files beginning with `_` are skipped. A file that raises on import is logged and skipped, not fatal. Scan order is user dir, project dir, group-policy dir, then plugin dirs (namespaced `custom_<plugin>_<stem>`).

There is **no sandboxing**. These files are imported and executed with your privileges. A project's `.igni/tools/` is therefore imported only once you trust the folder — opening a repository is not enough to run its tools; your own `~/.igni/tools/` and the group's are unaffected. See [Workspace trust](/docs/core/permissions-and-safety#workspace-trust).

## Connecting an MCP server

Create `.mcp.json` in the project root:

```json
{
  "mcpServers": {
    "filesystem": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/srv/data"],
      "env": { "LOG_LEVEL": "debug" }
    },
    "internal-api": {
      "type": "sse",
      "url": "https://mcp.internal.example/sse"
    }
  }
}
```

Four locations are read, later winning on name collision: `~/.igni/.mcp.json`, the group-policy dir, `<project>/.mcp.json`, `<project>/.igni/.mcp.json`. `type` defaults to `stdio`. Three transports exist: `stdio`, **streamable HTTP** (`"type": "http"`; `streamable-http` and `streamableHttp` are read the same) and `sse`, the older one; prefer streamable HTTP for a remote server. The two HTTP ones need a `url`.

- **Headers.** `http` and `sse` servers take `headers`. A value may name `${secret:NAME}` (one of the secrets the organisation gives this VM) or `${env:NAME}`; both are filled in at connect and never written back. A server whose headers name a secret igni does not hold is not connected, and the error names the placeholder, never a value.
- **A session's own headers.** A host sets headers for one server in one session with `set_mcp_session_headers` (`host.mcp.set_session_headers`), for example a person's own token. They win over the configured ones, live in memory only, and a connected server reconnects with them at once.
- **OAuth.** A server can take `oauth` with the client-credentials grant: `token_url`, `client_id`, `client_secret` (as `${secret:NAME}`), and optional `scopes` and `audience`.
  - igni sends `Authorization: Bearer <token>` on every request, keeps the token until a minute before it expires, and on a 401 fetches a new one and tries once more.
  - A session's own `Authorization` header wins over it.
  - The authorization-code grant (a person signing in in a browser) is not supported: a person's token comes from the host, as a session header.
- **Masking.** Header values, the client secret and the token are masked in every tool output and never logged. An air-gapped install checks HTTP URLs and `token_url` against its network policy.

Every MCP tool is namespaced `mcp_<server>_<tool>` on both transports, so a server exposing `read_file` cannot collide with anything built in.

Dependencies: the base install already requests agno's MCP extra (`agno[openai,ddg,sqlite,sql,mcp]`), and there is a standalone extra too — `pip install 'igni-core[mcp]'` pulls `mcp~=2.3`. If the SDK is missing, connect fails with `MCP dependencies not installed (pip install agno[mcp])`.

Three things to expect on first run:

- **Approval.** Only servers from `~/.igni/.mcp.json` connect without asking. Everything else — the project's `.mcp.json`, a group's, a plugin's — prompts once per (server, config path) and records the answer in `~/.igni/mcp-approved.json`. Where there is nobody to ask, such as a backend with no terminal, the server is not connected: "could not ask" never means yes. In the cloud, a person's approvals are kept on igni server instead and the file is not used.
- **Admin policy wins first.** `managed-settings.json` can set `mcp.required` / `allowed` / `denied`; `denied` takes glob patterns and is checked before your approval.
- **Zero tools is a failure.** A server that connects but advertises no tools is closed and reported as such, rather than sitting there looking connected.

Connection happens on the first message, from configuration only — there is no auto-detection. The agent pool and main team are rebuilt afterwards so the new tools become visible.

An agent definition chooses its servers with `mcp_servers`: omitted or empty means every connected server, a list names the ones it gets, and `mcp_servers: none` gives it none, so no MCP tool schemas are sent on its model calls. A sub-agent's MCP servers are named and attached by name, so the same sub-agent sends the same system prompt after a reconnect or a restart.

**Tracing.** While igni exports to your OpenTelemetry collector, each tool call igni sends to an MCP server carries the run's W3C trace context in its `_meta` (`traceparent`, and `tracestate` when there is one). A server that traces can continue it, so its spans join the turn's trace. With nothing exported no trace context is sent. See [OpenTelemetry, to your own collector only](/docs/core/configuration-and-precedence#opentelemetry-to-your-own-collector-only).

**A changed `.mcp.json` takes effect without a restart.** Every connect (the `ensure_mcp` RPC) re-reads the `.mcp.json` files first, the first connect included, so a server added or edited after the session was built starts with its new command. A later call reconnects only the servers whose config changed, drops the removed ones, and does nothing when nothing changed. The desktop app's MCPs page has a reload button that does this. If a file cannot be read, the backend keeps the config it last read. Individual tools can be switched off; the disabled set persists in `<project>/.igni/mcp-tool-state.json`, and re-enabling restores from a connect-time snapshot without a reconnect.

Plugin-bundled servers register as `<plugin>:<server>`, first-wins on collision.

## Language servers

Declare them in `<project>/.lsp.json` (or `~/.igni/lsp.json`, or a plugin's `.lsp.json`, namespaced `<plugin>:<name>`):

```json
{
  "lspServers": {
    "pyright": {
      "command": "pyright-langserver",
      "args": ["--stdio"],
      "languages": ["python"],
      "rootUri": null,
      "initializationOptions": {}
    }
  }
}
```

Only `command` is required. `languages` is informational — it shows up in discovery and routes nothing.

Each entry is a command igni starts, so a project's `.lsp.json` is read only once you trust the folder; the same holds for its `.monitors.json` and its plugins. `~/.igni/lsp.json` and plugin servers you installed yourself are unaffected.

The toolkit is two functions and no more: `lsp_list_servers()`, and `lsp_query(server, method, params)` — a raw JSON-RPC passthrough that hands back the response's `result` field. The model supplies the LSP method name and a JSON-encoded params string verbatim (`textDocument/definition`, `workspace/symbol`, …). Convenience wrappers like `lsp_definition` are intentionally absent. Servers launch lazily on the first query, and the toolkit is attached only when at least one is configured — no config file, no LSP tools in the manifest. A method the spec defines as a notification, such as `textDocument/didOpen`, is sent as one (with no id), so the document is opened and diagnostics come back.

## Permissions, briefly

Resolution is permission-aware: denied tools are dropped at build time and never reach the model, and tools at `ask` get `requires_confirmation_tools` set so agno raises a confirmation. Category defaults:

| Category | Default |
|---|---|
| `file_read` | `allow` (unmapped — see above) |
| `file_write` | `ask` |
| `shell_execute` | `ask` |
| `shell_restricted` | `allow` (unmapped) |
| `web_search` | `ask` |
| `web_fetch` | `ask` |
| `git_push` | `ask` |
| `git_destructive` | `ask` |
| `mode` | `default` |

A category set in `managed-settings.yaml` or your group's policy is final: no lower tier, including a trusted project's `allow` rules, can loosen it — a managed `shell_execute: ask` still asks even when a project allows `Bash`. A project's own permission rules count only once you trust the folder.

Six categories are wired. `file_write`, `shell_execute`, `web_search` and `web_fetch` name functions. `git_push` and `git_destructive` become shell rules: `git push` for the first; `git push --force`, `git push -f`, `git reset --hard`, `git clean`, `git checkout --`, `git branch -D`, `git stash drop`, `git stash clear` and `git filter-branch` for the second. Each matches the command on its own or after a separator (`cd repo && git push`). Only `file_read` and `shell_restricted` are inert.

A confirmation gate is only real if it names a function that exists. Two did not — web search and the former CodeIndex tool both ran unconfirmed while the code claimed otherwise — so `tests/test_every_tool_function_is_reachable.py` now asserts that every gated name is present on the built toolkit, and a sibling test forbids any shipped prompt from instructing a tool the model will never be given.

## Where to go next

- **[Building extensions](/docs/core/building-extensions)** — adding tools of your own.
- **[Permissions and safety](/docs/core/permissions-and-safety)** — the categories these tools fall into, and who may grant them.
- **[Hooks, workflows and scheduled tasks](/docs/core/hooks-workflows-and-scheduled-tasks)** — running your own code when igni does something.
