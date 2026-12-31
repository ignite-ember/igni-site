igni reaches a developer in two forms: the **desktop app**, which is how a person uses it, and the **CLI**, for scripts and CI. Both run the same agent on the developer's own machine and talk to your igni server for sign-in and models. This page covers installing each, signing in, and installing on a machine with no internet access. There are no IDE plugins; the desktop app and the CLI are the clients.

> **Note:** This documentation describes **1.0.32**, the current release, which installs `igni-core==1.0.32` itself. The backend is on PyPI as `igni-core`, so `pip install igni-core` gives you 1.0.32, the same version. The `ignite-ember` name on PyPI is now an alias that installs `igni-core`, but it is published only at **1.0.4**, so `pip install ignite-ember` gives you igni-core 1.0.4. `igni-core` keeps its files in `~/.igni` and moves an existing `~/.ember` there on first start. [Changes and upgrades](/docs/core/changelog) has the whole version story.

## The desktop app

The app is called **igni**. It is a Tauri application that shows igni's web interface and runs igni's backend beside it on your machine.

| Platform | Files | Notes |
|---|---|---|
| macOS | `.dmg` | Apple silicon only. macOS 26 or later. Signed with a Developer ID and notarised. |
| Windows | `.msi`, `.exe` | Not code-signed: Windows shows an "unknown publisher" prompt on first launch. |
| Linux | `.AppImage`, `.deb`, `.rpm` | |

Builds are attached to each release at [github.com/ignite-ember/igni-app/releases](https://github.com/ignite-ember/igni-app/releases).

**On first launch it installs its own backend.** The app downloads `uv`, uses it to install Python 3.12, creates a private virtual environment and installs `igni-core[decisions,otel]` at the app's own version. It needs network access for this, and at least 1 GB free before it starts. Two downloads follow in the background once igni is running, so neither holds up the first window:

- **igni's decision model**, the first time igni runs on this computer: the `typed-decisions` and `english` checkpoints, about 1.6 GB. The `multilingual` checkpoint (about 600 MB) follows the first time a decision in another language needs it. Nothing is downloaded while you are on Cloud, where decisions happen in your cloud workspace. A decision asked before the download finishes loads the model then.
- **Node.js 24.23.0 (LTS)**, which igni runs workflows with, from nodejs.org, once, for macOS (Apple silicon and Intel), Linux x64 and Windows x64. The download is checked against a SHA-256 pinned in the app before anything is unpacked, only the `node` binary and its licence are kept, under `<cache>/igni/node/node-v24.23.0-<platform>/`, and the app tells the backend where it is in `IGNI_NODE`. A download that fails is logged, and igni then runs workflows with the `node` on your `PATH`, and says so when there is none. On Cloud nothing is downloaded: workflows run in the cloud workspace.

Everything lands in a per-user cache:

| Platform | Cache |
|---|---|
| macOS | `~/Library/Caches/igni` |
| Linux | `$XDG_CACHE_HOME/igni` |
| Windows | `%LOCALAPPDATA%\igni` |

An install made before the rename keeps its `ember-code` directory beside the new one, and the app keeps using it — the virtualenv in it records absolute paths, so moving it would cost a full reinstall.

Later launches start straight away. A backend that crashes is started again, and every window follows it; the app gives up after three crashes in five minutes. If the backend is damaged, **Reinstall Backend (Clean)** in the app's menu starts again, removing the Node.js copy with the rest of the cache (the next start fetches it again); **Diagnose Backend** reports what it found.

The app does not put an `igni` command on your `PATH`. Install the CLI separately if you want one.

### Updates

The app checks for updates when it connects and installs them itself: the macOS app, the Linux AppImage, and the Windows `.msi` and NSIS installs. Each install fetches only its own signed payload, and checks its minisign signature against the public key it ships with. A `.deb` or `.rpm` install is not offered updates; install the new package over the old.

If the update check fails on a certificate, the error says why. For an unknown issuer — usually a company proxy that inspects TLS — add your organisation's CA to the system's trust store. The first-launch `uv` download trusts the system's certificates and honours `HTTPS_PROXY` too, so a first launch behind such a proxy works once the CA is installed.

| Setting | Effect |
|---|---|
| `update_check_ttl: 0` | No update checks at all. |
| `update_endpoint: https://…/latest.json` | Check a release mirror inside your network instead of GitHub. |
| `air_gapped: true` | No request unless `update_endpoint` names a mirror. |

Set these in `~/.igni/config.yaml`, in the managed-settings file, or in a group's settings policy. Managed settings win, then group policy, then the user file.

## The desktop window

### The sidebar

"+ New chat" sits at the head of the sidebar, chats are grouped by folder (each group collapses), and the account menu is at the foot, with igni's version and the Appearance toggle at its top. Chats are listed newest first by their last message: a chat moves to the top the moment a message goes in, in every window, before the reply starts. A rename does not move it.

Each chat shows what it is doing:

| What you see | What it means |
|---|---|
| A small turning ring in igni orange | A run is working in that chat. |
| An amber "waiting" pill | The run waits on your approval. |
| A blue dot and a brighter name | A run finished while you were elsewhere. It stays unread until you open the chat. |

**Read state follows you.** The chat on screen is marked seen while the window is visible, so a chat you read in one window, or on one device, is read everywhere. The backend keeps it, and a run that finishes later makes the chat unread again.

The open chat's row has a compact menu.

**Scheduled runs are chats of their own.** Each run of a [scheduled task](/docs/core/hooks-workflows-and-scheduled-tasks) opens a new chat, listed in the sidebar under its task, newest first, with how it ended. A run's notification opens that run, and a run waiting on your approval says so. A task's page sets how it runs — **Ask**, **Auto** or **Strict** — and lists its runs; only igni's window can set Auto, so a task the agent creates starts in Ask. A task that waits for your cloud workspace to be signed in tells you, with a button that takes you there.

### The cat

A small cat sits beside "+ New chat" and shows what igni is doing:

| The cat | When |
|---|---|
| Thinks | A run is starting. |
| Works | The reply is streaming. |
| Waits | A run asks for your approval. |
| Is alarmed, for a few seconds | A run failed. |
| Is happy, for a few seconds | A run of 15 seconds or more finished. |
| Is happy, for 3 seconds | Your message reads as pleased with igni. |
| Closes its eyes, for 3 seconds | Your message reads as displeased with igni. |

When the open chat is idle, the cat shows what your other chats are doing. Its eyes follow the pointer; where the window has no hardware graphics it is drawn still, but its states still change. The account menu's **Cat in the header** switch hides it on this device.

**How it knows how you feel.** The backend's local Laya model reads whether each message you send is pleased or displeased with igni, in any language, and tells the window the verdict and how sure it is. Nothing leaves your machine for this. Without the decision model, the cat simply never reacts to a message. How an integrator can listen to the same reading is in [Building extensions](/docs/core/building-extensions#how-a-message-feels-about-igni).

The cat is [Open Bot Avatar](https://github.com/DominikScholz/open-bot-avatar) (MIT), credited in the app's `NOTICE`.

### Files beside the chat

The folder button in the header, next to the bell, docks a read-only **Files** viewer to the right of the chat, which stays live on the left. The divider resizes it (its width is remembered on this device), and a full-screen toggle hides the chat and the sidebar.

- **Each chat has its own files.** Its open tabs, the folder shown in the tree and its terminals are the chat's: switching chat shows that chat's set, and coming back shows it as you left it.
- **Files open as tabs**, each keeping its scroll position; the tabs scroll sideways when there are many.
- **One search box** browses folders and finds files anywhere in the project.
- **The tree follows the project.** A file or folder made in the terminal, written by the agent or uploaded, and a deletion, shows within a second or two, on this computer and in the cloud. Empty folders show too, and you can browse into them.
- **Markdown is rendered**, with sanitised HTML, code blocks you can copy and collapse, and mermaid diagrams. A Source / Preview toggle shows the text, a link to a file in the project opens in the viewer, and a link to a heading lands on it.
- **Images and PDFs are drawn in place**, up to 10 MiB, and an image zooms, following your fingers. Another binary file shows a card that says the viewer cannot show it, with **Open externally** where opening it in your default app is possible.
- **The files a message carries are drawn under it.** A file pill or an attachment opens in igni's own viewer, on this computer and in the cloud; there is no "Open in editor" option.
- **A file under "Edited" in an agent's activity opens the file the agent edited.** A path igni cut short is completed from the tool's result; one that cannot be completed shows no chip.

### The terminal

The terminal button beside the folder button opens interactive shells on igni's machine — this computer, or your cloud workspace when you are on Cloud — in the right-hand dock, alone or below the files with a splitter.

- **Shells are tabs**, and ⌃⇧\` opens a new one while the terminal has focus. A terminal opens in its chat's folder, and each chat keeps its own terminals: switching chat, or hiding the terminal, leaves its shells running, and coming back shows what they printed meanwhile (the last 256 KiB of each).
- **While it has focus the terminal keeps the keyboard**, so Escape goes to the shell instead of stopping a run.
- **A chat may have 8 terminals open, and igni 64 in all.** When a dropped connection comes back (a cloud workspace that slept, a restart of the connection), a tab reattaches to the same shell and redraws what it printed meanwhile; only when igni no longer has the shell (igni itself restarted) does it open a new one, and say so. A shell that ends stays ended until you press Enter or ask for another.
- **Your organisation can turn the terminal off** with `permissions.allow_terminal: false` in managed settings or group policy; the terminal then says so instead of opening, and terminals already open run until they close. Opening and closing a terminal are written to igni's audit log, never what was typed or printed. See [Permissions and safety](/docs/core/permissions-and-safety).

### Search across chats

Find grows out of the search icon in the header. Chat search has a **This chat / All chats** scope. All chats searches every conversation in the project, newest chat first, and a result opens the chat it was found in.

### The chat

- **A turn's tools and thinking collapse into one activity group**, with a dot per step, the live lines and the counts; the thinking under the steps shows four lines while it runs and three once done.
- **Every agent a run starts is one collapsed single-agent form**, stacked under the turn: a spawn's form sits under its parent's, a team (`spawn_team`, every mode) makes no form of its own, and a workflow run is one container of the same forms. Every card of a turn settles when the run ends, and a timeout or a cancel ends the team members still working, with the reason.
- **Each command card opens to its own output**, also when commands run in parallel. A `$` command waits up to 150 seconds for its answer, and one that cannot run ends its card with the reason. A `$` command's output is not saved in the chat's history, and a sub-agent's command output arrives as a one-line preview.
- **The context ring shows how full the model's window is:** green below 70%, yellow below 90%, then red. Context operations show in the session readout. The status chips sit in the header, right of the sidebar toggle.
- **A message typed while a turn works is queued**, shown as queued, and sent where the turn took it.
- **A retry is a live status in the toast stack**, saying when it tries again. Notifications are quiet toasts and a sheet grouped by day, with an icon, a hue and a louder card per category for what needs you.
- **A cloud igni that restarts reads as reconnecting**, for up to a minute, not as a failure. The composer takes typing meanwhile, Enter keeps the draft until the connection is back, and a draft typed while igni is unreachable survives the reconnect.

### MCPs, Extensions and Plugins

The three pages are one card catalogue, each with a search, a filter and a sort in its header. MCPs filter by connected, disconnected or needs approval; Extensions by ready, failed or starting; Plugins by category, which the marketplace also sorts by.

Agents, Skills, Workflows, Scheduled tasks, Watcher and Loop are pages of cards too, and an agent, a skill, a workflow, a process, an MCP server, a task or a hook opens its own page. A skill card opens the skill's page; only its play button runs it. The Agents page shows its cards in two columns.

- **The MCPs page reloads `.mcp.json`.** Its refresh button picks up a server you added, edited or removed, without restarting the app. See [Connecting an MCP server](/docs/core/tools-mcp-and-language-servers#connecting-an-mcp-server).
- **An MCP server that failed says what to check** — for example *"Couldn't start “mcp-server-github”: command not found. Install it, or fix the command in .mcp.json."* The raw error stays in the line's tooltip, and a server's tools are listed without the `mcp_<server>_` prefix.
- **An extension opens onto its own page**: settings, the pages and commands it adds, its tools and its notices.

### Approvals and Stop

**Stop and Escape stop every run the chat has going.** While an approval waits, **Stop** takes Send's place and does what Escape does: rejects the waiting approvals and stops the run. The indicator says "Waiting for your approval", and a message you type then starts a new run instead of queueing behind the paused one. An approval the backend dropped leaves the screen, and so does one that was answered.

**Edit a call before you allow it.** Where an approval has an **Edit** button, its arguments become fields, and **Allow with changes** runs the call with them.

**An ask tells you when igni is not in front.** An approval that opens while the window is hidden, or another app has the focus, raises a notification. One your organisation wants signed says *"Approve … on your phone"*: you can reject it in the app, but only [your phone can allow it](/docs/core/permissions-and-safety#asks-decided-on-a-phone).

**Every approval a team asks for stays on screen.** Members pause one by one, and each new approval adds to the ones already open; reopening the chat shows every waiting run's approvals. An approval marks the team member that asked, and that member runs again once you answer. Switching to a looser mode (Auto, say) settles what the agent, a sub-agent or a team member was already waiting on, where the new mode allows it.

**A folder you trusted is not asked about again** after a reload or a reconnect: the window asks about the chat's own folder.

### This computer or the cloud

The desktop can run igni on this computer or in your cloud igni, as your group's mode allows ([the group's mode](/docs/core/configuration-and-precedence#where-igni-runs-the-group-s-mode)):

| Group mode | What the app does |
|---|---|
| `local` | Nothing new. The app never dials the cloud. |
| `local_and_cloud` | *This computer · Cloud* sits in the account menu. |
| `cloud` | The app runs only a small backend for sign-in and the group's policy, and the status line's chip shows Cloud with no switch. |

A mode change applies while the app runs: a group move or a mode change shows in the switch as soon as the new group pack arrives, and coming back to the window asks igni server again, at most every ten seconds. On *This computer* with no Cloud option, hovering the label says why. The status line says how the cloud is doing — `Cloud`, `waking…`, `sign in` or `offline` — and banners cover signing in, an unreachable cloud (with **Use this computer** when that is allowed), a refusal and a busy cloud. When igni server itself does not answer, for example when it is switched off overnight, the banner says *"Your server can't be reached."* A badge counts runs and approvals still waiting on this computer. The cloud is checked again whenever the server address changes, and a failed check is retried within about 30 seconds.

**On Cloud, everything comes from your cloud workspace.** The folder, the files, the viewer, the terminal and the settings are the workspace's and its group's; nothing is taken from this computer unless you upload it.

- **The folder chip opens a browser of the workspace's folders.**
- **Upload when you want to.** **+** offers *Upload from this computer…* and *Attach from your workspace…*; drag-and-drop and paste upload too, and say "Uploaded to your cloud workspace".
- **Switching to Cloud stops igni on this computer**, apart from the small backend kept for sign-in; switching back starts it again.
- **A cloud window never opens files on this computer.** The folder dialog, opening and revealing a file, and the hooks panel's file links are refused or hidden there, and *Restart Backend* and *Reinstall Backend* are hidden.
- **A sign-in that did not get through is tried again** — the workspace still waking, a busy or restarting gateway, a timeout: four tries in all, 1, 3 and 9 seconds apart, while the banner says *"Signing in to your cloud igni didn't go through. Trying again (2 of 4)…"*. A refusal is never tried again. When igni in the workspace answers that it could not reach igni server, it takes over the retrying and the app follows it.

Extensions work in the cloud too: their pages are served through the app's shell. Your session token never enters the window; the shell relays the connection over loopback and dials the gateway over verified TLS, honouring `HTTPS_PROXY` and `NO_PROXY`. What the server has to provide for the switch is in [Cloud workspaces: what has to be set](/docs/server/cloud-workspaces).

**Pick a cloud space.** Where your organisation lets you keep more than one cloud workspace, the app lists them under **Cloud** as *Spaces*. Each is a machine of its own, with its own files and chats.

- **Pick one** to open it; every window moves to it.
- **New space…** asks for a name and, where there is a choice, the profile it runs on.
- **Rename or delete** one from its row. Deleting erases its machine with its files and chats, and can't be undone. Your default space can't be deleted.

It needs igni server 0.21.0, where an org admin raises the number of spaces a group's people may keep.

Until a server offers a cloud igni, the app finds none and behaves as it did before.

## The CLI

```bash
pip install igni-core
```

The package is **`igni-core`** — the name igni's backend and CLI were renamed to when the monolith was split — and it is on PyPI, so install it directly. The `ignite-ember` name is an alias package that carries metadata and nothing else and depends on `igni-core` at the same version, but it is published only at 1.0.4, so `pip install ignite-ember` gives you igni-core 1.0.4; prefer `pip install igni-core`. It needs **Python 3.12** exactly. `igni-core` installs the command `igni`.

Optional extras:

| Extra | Adds |
|---|---|
| `decisions` | igni's local decision model, used by Bypass mode's last check. The desktop app always installs it. |
| `mcp` | MCP server support. |
| `web` | The older `duckduckgo-search` package. Web search works without it: its DuckDuckGo dependency comes with the base install. |

The CLI has no interactive chat in the terminal. Run with no arguments, it says so and lists what it can do:

```bash
igni -m "explain src/auth.py"          # one message, then exit
git diff | igni -p                      # stdin in, answer out
igni -c -m "and the tests?"            # continue the last session
igni --model platform-review-lora -m "review this branch"
```

Other flags set the permission mode (`--read-only`, `--accept-edits`, `--auto-approve`, `--strict`), turn off web tools (`--no-web`), work in a git worktree (`--worktree`) or add directories (`--add-dir`). See [Permissions and safety](/docs/core/permissions-and-safety).

Four subcommands exist: `igni ext`, for [extensions](/docs/core/building-extensions); `igni login`, which signs in to your igni server; `igni migrate`, which migrates igni's own database; and `igni trust`, which records whether a folder may run its own code.

### `igni ext`

`igni ext` has six subcommands:

| Subcommand | What it does |
|---|---|
| `igni ext doctor [bundle]` | Checks a bundle's manifest, then starts it the way igni would and asks it over MCP for its tools |
| `igni ext install <source>` | Installs an extension you are developing, from a directory or a repository |
| `igni ext sync` | Brings the local store in step with the extensions igni server lists as switched on for your group |
| `igni ext list` | Lists what is installed in this deployment |
| `igni ext remove <extension-id>` | Removes an installed extension |
| `igni ext init <directory>` | Scaffolds an extension that runs |

`igni ext sync` is what the desktop app does at start-up and at sign-in, for a terminal. igni server lists the extensions switched on for the signed-in person's group, and the sync downloads, verifies and stores what is new or changed, removes what is no longer listed, and leaves a development install of the same id alone. It starts and stops nothing: igni's backend starts what is stored when it boots, and an `igni -m` run syncs by itself first.

`igni ext install` is for development only. It needs `IGNI_DEV_EXTENSIONS=1`, because extensions otherwise reach a machine from their services through igni server.

## Signing in

Neither client asks for a server address if you have published one. A developer types their work email; igni looks up the address's domain and finds your server from a record you publish, either the file `https://<domain>/.well-known/igni.json` or the DNS TXT record `_igni.<domain>`. How to publish it is in [Administering your organisation](/docs/server/administering-your-organisation). Without a record, the app asks "Where is your igni?" and takes a URL.

Sign-in then opens **your** deployment's sign-in page in a browser, with whichever methods you enabled. Picking an organisation gives the client a token for 30 days. The CLI writes it to `~/.igni/credentials.json` with mode `0600`.

The CLI's settings point it at the server:

```yaml
# ~/.igni/config.yaml
api_url: https://igni.example.com
# portal_url is worked out from api_url when not set
```

**The CLI signs in headlessly; the desktop app does not.** `igni login` runs the same flow as `/login`, printing the address to open so that a machine with no browser of its own can still finish. `igni login --token-stdin` keeps an access token read from stdin, once igni server has accepted it, and is the path for a script or a CI job that already holds one:

```bash
printf %s "$IGNI_TOKEN" | igni login --token-stdin
```

The token is never taken as an argument, so it does not land in the shell's history or in the process list. The token expires after 30 days.

Signing in through a browser also fetches your group's pack of agents, skills, hooks and settings, verifies it and caches it on disk under `~/.igni/group-policy/`. The `--token-stdin` path keeps the token and nothing else; the pack arrives the next time you sign in through a browser.

After sign-in, the client asks your server which models it serves and registers them. See [Models and the Factory](/docs/core/models-and-the-factory).

## Where igni keeps things

| Path | What |
|---|---|
| `~/.igni/config.yaml` | Your settings |
| `~/.igni/credentials.json` | Your sign-in token |
| `~/.igni/group-policy/` | What your organisation's group ships: agents, skills, hooks, settings |
| `<project>/.igni/` | The project's settings, agents, skills and commands |
| `<project>/igni.md` | The project's instructions to the agent |

The full order in which these apply is in [Configuration and precedence](/docs/core/configuration-and-precedence).

## Installing with no internet access

igni works in a network with no route to the internet: everything it needs runs on your servers. Set `air_gapped: true` — in a managed-settings file, a group's settings policy, `~/.igni/config.yaml`, or with `IGNI_AIR_GAPPED=1`. A project's own `.igni/config.yaml` cannot set it or switch it off.

In air-gap mode igni makes no outbound connections of its own:

- no update checks, and no desktop updater call except to your own `update_endpoint`;
- no web search or fetch;
- no public plugin marketplace, and no model downloads on the desktop app's first launch;
- `igni ext install`, MCP servers reached by URL, and HTTP hooks are refused unless their host is inside your network;
- the Agno framework's own run telemetry to `os-api.agno.com` stays off — it is off on every install, and in air-gap mode even an explicit `AGNO_TELEMETRY=true` is overruled;
- OpenTelemetry, if your organisation set a collector (`telemetry.otlp` in managed settings or group policy), is exported only to a collector inside your network. The app's window hands its spans to igni, which exports them by the same rule; the window itself never reaches the collector.

A host is inside if it is a local path or `file://`, loopback, the host of your igni server, update endpoint or plugin marketplaces, or listed under `network.internal_hosts`:

```yaml
air_gapped: true
network:
  internal_hosts: ["git.acme.internal", "*.svc.acme.internal"]
```

Only user, group-policy and managed settings may set `network`; a project's config cannot widen it.

What the agent runs on a person's behalf — a shell command such as `curl` or `pip`, an MCP server started as a local process, a command hook — is an ordinary program, and your network limits it as it limits any other. Air-gap mode does not sandbox those; run igni behind a deny-all egress rule.

The managed-settings file, which a user cannot override:

| Platform | Path |
|---|---|
| macOS | `/Library/Application Support/igni/managed-settings.yaml` |
| Linux | `/etc/igni/managed-settings.yaml` |
| Windows | `%PROGRAMDATA%\igni\managed-settings.yaml` |

**The CLI** installs from your own package mirror:

```bash
python3.12 -m venv /opt/igni/venv
/opt/igni/venv/bin/pip install --index-url https://pypi.example.internal/simple \
  "igni-core[decisions]==<version>"
```

**The desktop app** cannot download its backend, the decision model or Node.js, so give it them. Install `igni-core[decisions,otel]` at the app's version into a Python 3.12 environment as above (without the `otel` extra igni exports no telemetry), then point the app at it:

```yaml
air_gapped: true
runtime_python: /opt/igni/venv/bin/python
```

`IGNI_RUNTIME_PYTHON` in the environment does the same and wins. The app uses that interpreter as it is and downloads nothing. If it is missing or cannot import igni, the app refuses with a message naming the setting.

**Node.js** for workflows: air-gapped, the app downloads nothing and sets `IGNI_NODE` only when a copy is already in `<cache>/igni/node/node-v24.23.0-<platform>/`, so place the official build there yourself, or install `node` on the machine's `PATH`, which igni uses otherwise.

**The decision model** has to be copied in. On a machine that can reach Hugging Face:

```bash
HF_HOME=/tmp/laya python -m igni_core.prefetch_models
```

That fetches the `typed-decisions` and `english` checkpoints, about 1.6 GB; with `IGNI_DECISIONS_APPROVALS_ONLY=1` it fetches `typed-decisions` alone. To have the `multilingual` checkpoint too (about 600 MB, for decisions in other languages), also run:

```bash
HF_HOME=/tmp/laya huggingface-cli download convaiinnovations/laya --include "multilingual/*"
```

Then copy `/tmp/laya/hub/models--convaiinnovations--laya` into the target machine's `~/.cache/huggingface/hub`. Without the model, Bypass mode's last check uses its rules alone: a call a rule flags is asked about, anything else runs, and igni logs once why.

## Not finished

- **No Intel Mac build.** macOS builds are for Apple silicon only.
- **Windows and Linux builds are not code-signed.** A `.deb` or `.rpm` install does not update itself.
- **The cloud switch needs a server that offers a cloud igni.** Until one does, the app finds none and runs igni on this computer. See [Cloud workspaces](/docs/server/cloud-workspaces).
- **The desktop app has no headless sign-in.** The CLI signs in headlessly with `igni login --token-stdin`, as above.
- **The offline update bundle does not carry the clients.** See [Offline updates](/docs/server/offline-updates).

## Where to go next

- **[Project context, rules and memory](/docs/core/project-context-and-memory)** — what igni reads in a project before it answers.
- **[Agents and orchestration](/docs/core/agents-and-orchestration)** — the agents that ship, and how to write your own.
- **[Changes and upgrades](/docs/core/changelog)** — which version is which, where each one's release notes live, and what changed between them.
