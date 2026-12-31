# igni app: changes and upgrades

The igni app is the desktop app and the web client. It ships **in lockstep with igni-core**: the two share one version number, the app installs the backend at its own version on first launch, and the app's release refuses to build unless that version of igni-core is already on PyPI. The backend-side changes — the package rename, `~/.ember` → `~/.igni`, the Python floor — are in [the core changelog](/docs/core/changelog).

## Version now

| Package | What it is | Repository | Version now |
|---|---|---|---|
| igni app | the desktop app and the web client | `ignite-ember/igni-app` | 1.0.32 |

**The old repository name still works.** `github.com/ignite-ember/igni` redirects to `github.com/ignite-ember/igni-app`.

## What is published

| | Published |
|---|---|
| igni app | GitHub Releases **v1.0.32**, **v1.0.30**, **v1.0.29**, **v1.0.28**, **v1.0.27**, **v1.0.26**, **v1.0.22**, **v1.0.20**, **v1.0.19**, **v1.0.18**, **v1.0.17**, **v1.0.14**, **v1.0.10**, **v1.0.8**, **v1.0.7** and **v1.0.6** |

**This documentation describes 1.0.32** — the current release. There is no 1.0.21, 1.0.23, 1.0.24, 1.0.25 or 1.0.31 of the app: each release carries everything since the one before it. Each release's notes are `docs/releases/v<version>.md` in igni-app, which the release publishes as its GitHub Release text.

## igni app 1.0.6

1.0.6 is the desktop app's new look, and installs `igni-core==1.0.6`. The release notes are [docs/releases/v1.0.6.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.6.md) in igni-app; [the desktop window](/docs/app/installing-igni#the-desktop-window) describes what it added.

- **The sidebar says what every chat is doing**: a turning ring while a run works, an amber "waiting" pill while it waits on your approval, and a blue dot until you open a chat whose run finished while you were elsewhere. Read state follows you across windows and devices, and chats are listed newest first by their last message. "+ New chat" moved to the head of the sidebar and the account menu to its foot.
- **A read-only Files viewer docks beside the chat**, with tabs, one search box, rendered Markdown (with mermaid), and images and PDFs drawn in place.
- **Chat search has a This chat / All chats scope.**
- **MCPs, Extensions and Plugins read as one card catalogue.** The MCPs page reloads `.mcp.json` without a restart, a failed MCP server says what to check, an extension opens onto its own page, and plugins show and filter by category.
- **Stop shows while an approval waits**, and does what Escape does. An approval the backend dropped leaves the screen.
- **This computer or the cloud.** The desktop can run igni on this computer or in your cloud igni, as your group's mode allows, with the cloud's state on the status line. Until a server offers a cloud igni, the app behaves as before.
- **Linux and Windows installs update themselves**: `latest.json` carries the AppImage, the `.msi` and the NSIS installer, each with its own signature. A `.deb` or `.rpm` install is not offered the AppImage.
- **A certificate problem says so**, in the updater and in the first-launch `uv` download, which now trusts the system's certificates and honours `HTTPS_PROXY`.
- **A backend that crashes is started again**, up to three crashes in five minutes.
- **The Linux menu and the Windows bridges work.** Close, Minimize and Maximize work on Linux; external links, menu events and `igni://` links reach the page on Windows.
- **Two browser tabs on one chat both work**, and the visualizer's card says what it could not draw and tells the backend what it drew.

**The repository is the app.** The backend, the CLI and the cloud layer are `igni-core`, and the SDKs are `igni-sdk`; igni-app holds the desktop shell and the web client. The app's wire contract is igni-core's, byte for byte, and the release names its own backend and refuses to run unless PyPI serves that version.

**Fixes from the end-to-end test campaign**, run against the real backend, server and model, each one held by a test:

- **The window tells the truth about the igni server.** The account chip's `cloud_connected` follows the last real request the session made — a connection error, a timeout or a 5xx makes it false, the next success makes it true — with no polling and no extra traffic. A 401 or 403 stays a credentials problem, not a reachability one.
- **A signed-in person is not pushed to a login form because the server is down.** The sign-in wall follows the account, not the connection: the chip reads "signed in, but the igni server is not answering" and the person stays signed in.
- **A pending approval survives the tab it was asked in.** Closing the tab no longer strands a run that is waiting for an answer.
- **The app's per-launch window token no longer sits in the process list.** The shell hands the backend its token over a pipe (`IGNI_WS_TOKEN_FD`) rather than on the command line.
- **The AppImage starts the backend with your environment**, not the AppImage mount's, so a fresh Linux install gets past the loading page.
- **The File menu says what it did**: a refused *Reinstall Backend* names the reason, *Restart Backend* brings every window back with it, and *Diagnose Backend* reports the interpreter the app actually runs.
- **The released `.dmg` carries the stapled `.app`**, so a first launch offline passes Gatekeeper.

Its first start adds one table to the global database, for the chats' read state.

## igni app 1.0.7

1.0.7 installs `igni-core==1.0.7`. The release notes are [docs/releases/v1.0.7.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.7.md).

- **A cat beside "+ New chat" shows what igni is doing.** It thinks while a run starts, works while the reply streams and waits while a run asks for your approval; when the open chat is idle, it shows what your other chats are doing. It is alarmed for a few seconds after a run fails, and happy for a few seconds after a run of 15 seconds or more finishes. The account menu's **Cat in the header** switch hides it on this device. See [the cat](/docs/app/installing-igni#the-cat).
- **The window hears how you feel about igni.** The backend's local Laya model reads whether each message you send is pleased or displeased with igni, in any language, and nothing leaves your machine for this. When you are pleased the cat is happy for 3 seconds; when you are displeased it closes its eyes for 3 seconds.

## igni app 1.0.8

1.0.8 installs `igni-core==1.0.8`: the app in its own look from end to end, scheduled runs as chats of their own, a terminal, and a quieter way to hear about retries and notifications. The release notes are [docs/releases/v1.0.8.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.8.md).

- **Each scheduled run is a chat of its own**, grouped under its task in the sidebar, newest first, with how it ended. A task's page sets how it runs — Ask, Auto or Strict — and lists its runs; only igni's window can set Auto. A task that waits for the cloud sign-in tells you, with a button that takes you there. See [the sidebar](/docs/app/installing-igni#the-sidebar).
- **A terminal beside the files.** The terminal button opens interactive shells on igni's machine in the right-hand dock, with tabs; hiding it keeps its shells running, and a terminal your group's policy turns off says so. See [the terminal](/docs/app/installing-igni#the-terminal).
- **A turn's tools and thinking collapse into one activity group**, and the context ring is green to 70%, yellow to 90%, then red. The chat's tool cards, plan card, errors and approvals are redesigned; a workflow run is one container and a team run shows the single agent's form per sub-agent.
- **Agents, Skills, Workflows, Scheduled tasks, Watcher and Loop are pages of cards**, and an agent, a skill, a workflow, a process, an MCP server, a task or a hook opens its own page.
- **Stop and Escape stop every run the chat has going**, and a message typed while a turn works is queued and sent where the turn took it.
- **An attachment opens only in igni's own viewer**, with no "Open in editor" option. The files a message carries are drawn under it, an image in the viewer zooms, a heading link lands on its heading, and the open-file tabs scroll sideways.
- **A retry is a live status in the toast stack**, and notifications are quiet toasts and a sheet grouped by day.
- **On Windows** the backend no longer opens an empty console window, and the window title names the project folder.

## igni app 1.0.10

1.0.10 installs `igni-core==1.0.10`. Cloud means the whole cloud workspace, and each chat keeps its own files and terminals. The release notes are [docs/releases/v1.0.10.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.10.md).

- **On Cloud, nothing comes from this computer.** The folder, the files, the viewer, the terminal and the settings are the cloud workspace's and its group's. The folder chip browses the workspace's folders, **+** offers *Upload from this computer…* and *Attach from your workspace…*, switching to Cloud stops igni on this computer apart from the sign-in, and Restart and Reinstall Backend are hidden on Cloud. See [This computer or the cloud](/docs/app/installing-igni#this-computer-or-the-cloud).
- **Every chat has its own open files, folder and terminal tabs**, and its terminals keep running while you are in another chat. A terminal opens in its chat's folder.
- **The decision model is no longer downloaded at install.** It downloads in the background on the first run on this computer, and never while you are on Cloud; the `typed-decisions` and `english` checkpoints (about 1.6 GB) come first, other languages when first needed.
- **The Agents page is two columns of cards again.** The cloud is checked again whenever the server address changes, a failed check is retried within about 30 seconds, and hovering "This computer" says why there is no Cloud switch.

**Upgrading:** the first local run after the upgrade fetches the decision model in the background; the app is usable while it does.

## igni app 1.0.14

1.0.14 installs `igni-core==1.0.14`. The release notes are [docs/releases/v1.0.14.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.14.md).

- **The files panel follows the project.** A file or folder made in the terminal, written by the agent or uploaded, and a deletion, shows within a second or two, in Cloud mode too, and empty folders show in the tree.
- **A cloud sign-in that did not get through is tried again**: four tries in all, 1, 3 and 9 seconds apart, with *"Trying again (2 of 4)…"* on the banner. A refusal is never tried again. When igni in the VM answers that it could not reach igni server, it takes over the retrying and the app follows it.
- **The Local/Cloud switch keeps up.** A group move or a mode change shows as soon as the new group pack lands, and coming back to the window asks igni server again, at most every ten seconds. The account chip's group is asked again until the backend answers.
- **A cloud igni that restarts reads as reconnecting** for up to a minute, the composer keeps taking typing, and a draft typed while igni is unreachable survives the reconnect.
- **A click just after the Trust dialog answers** no longer lands on what lay beneath it, and New chat closes the open page.

## igni app 1.0.17

1.0.17 installs `igni-core==1.0.17`. The release notes are [docs/releases/v1.0.17.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.17.md).

- **Workflows have a Node.js to run on.** The app downloads Node.js 24.23.0 (LTS) once, in the background, checks it against a SHA-256 pinned in the app, keeps it in its cache and tells the backend where it is in `IGNI_NODE`. Air-gapped or on Cloud nothing is downloaded. See [the desktop app](/docs/app/installing-igni#the-desktop-app).
- **Every approval a team asks for stays on screen.** New approvals add to the open ones instead of replacing them, and reopening the chat shows every waiting run's approvals.
- **The banner says "Your server can't be reached."** when igni server does not answer, for example when it is switched off overnight.

**Upgrading:** the first local start after the upgrade fetches Node.js in the background; the app is usable while it does. *Reinstall Backend (Clean)* removes the Node.js copy with the rest of the cache, and the next start fetches it again.

## igni app 1.0.18

1.0.18 installs `igni-core==1.0.18`. The release notes are [docs/releases/v1.0.18.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.18.md).

- **Every agent on its own form.** Each agent a run starts is one collapsed single-agent card under the turn: a nested spawn sits under its parent's card, a team makes no form of its own, an approval marks the member that asked, and every card settles when the run ends. A timeout or a cancel ends a team's members still working, with the reason. A workflow's `agent()` before any `phase()` is no longer dropped, and a `parallel()` inside a lane no longer closes the outer group.
- **Command cards open to their own output.** Parallel commands each show their own output, a `$` command waits up to 150 seconds for its answer instead of 60, and a command that cannot run ends its card with the reason.
- **A file under "Edited" opens the file the agent edited**, and a path that cannot be completed shows no chip rather than a wrong one.
- **A folder you trusted is not asked about again** after a reload or a reconnect.
- **Known limits:** tool results carry no tool call id, so they are matched to calls in the order the model framework reports them; a `$` command's output is not saved in the chat's history; a sub-agent's command output arrives as a one-line preview.

The backend side of 1.0.18 (workflow `agent()` options, group workflows, `mcp_servers: none`, `Retry-After`, secrets in a cloud workspace) is in [the core changelog](/docs/core/changelog).

## igni app 1.0.19

1.0.19 installs `igni-core==1.0.19`. The release notes are [docs/releases/v1.0.19.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.19.md).

- **The window's spans reach the organisation's own collector.** When an organisation names its own OpenTelemetry collector for igni (`telemetry.otlp` in the managed settings or the group's policy pack, or `OTEL_EXPORTER_OTLP_ENDPOINT`), the app times what a person waits for: a run to its first event and its end, each RPC, a slash command, an approval, the page's load, an uncaught error by its type and place, and on the desktop each start of the backend. The message that starts a run, an RPC, a command or an approval carries the span's `traceparent`, so igni's and igni server's spans are its children. The window hands its spans to igni (`telemetry_export`), which exports them with its own pipeline, credentials and rules; no collector address or credential is ever in the window, and no message, prompt, file, path, URL, command argument or error text is recorded. Nothing goes anywhere without a collector.
- **The desktop installs `igni-core[decisions,otel]`.** A provisioned interpreter (`runtime_python`) needs the `otel` extra too, or igni exports nothing.
- **A connect to the Cloud is one trace.** The switch to Cloud, Retry and Sign in are each a `cloud connect` span while the organisation collects telemetry. The desktop shell sends its `traceparent` on the calls the action makes of igni server and the Fleet gateway, so the click, the connect, the wake and the node calls are one trace in the organisation's collector. The shell forwards the header and nothing else.

The backend side of 1.0.19 (the conversation read from the prompt cache, `prompt_cache_ttl`, and igni's logs, decisions service and extensions reaching the collector) is in [the core changelog](/docs/core/changelog).

## igni app 1.0.20

1.0.20 installs `igni-core==1.0.20`. The release notes are [docs/releases/v1.0.20.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.20.md).

- **A run that dies on a rate limit (429) or a dropped model connection shows as failed** on the organisation's own collector, with `error.type` = `run_error`. Before, only a run ending in an `error` frame was marked failed, so the "Runs per minute and how they failed" panel of igni server's App sessions dashboard never showed these runs. The frame's text is never recorded. An approval whose resumed run ends this way is failed the same way.

The backend side of 1.0.20 (a long chat no longer reading the whole chat again on every turn, and a tool call the person refuses counted and traced as denied) is in [the core changelog](/docs/core/changelog).

## igni app 1.0.22

1.0.22 installs `igni-core==1.0.22`. The release notes are [docs/releases/v1.0.22.md](https://github.com/ignite-ember/igni-app/blob/v1.0.22/docs/releases/v1.0.22.md). 1.0.21 was never released as its own version, so this release carries everything since 1.0.20; an app on 1.0.20 updates straight to it.

- **Your cloud says when it is waiting for room.** When your organisation's cloud has no room to start your igni, the waking overlay reads **"Waiting for room — position 4"** (with ", about 2 min" only when the gateway has an estimate) and says why: your organisation's limit on workspaces running at once, a limit set for an app or a workspace profile, or the servers being full. The chat stays behind it and you can keep typing; the status line reads **Cloud · waiting…**. The wait lasts up to your organisation's longest wait (15 minutes unless an administrator changed it); after that the banner says **"Your cloud had no room for 15 minutes. Retrying…"** and the app tries again on its usual schedule, with **Use this computer** still offered where your organisation allows it. It needs Fleet 0.1.17 or later, which igni server 0.15.0 carries; with an older gateway a busy cloud reads "Your cloud is busy" as before.
- **A run that ends with `run_error` says what it failed on.** Since igni-core 1.0.21 the frame carries a `code` (`pii_detected`, `prompt_injection` or `input_not_allowed`) and, for a refusal, its `findings`: what was found and where, never the value.

The backend side of 1.0.22 (an app's VM approving its own tool calls by the policy its org admin sets, a workflow run read back and followed from any point, a refused workflow `agent()` call that says why) and of 1.0.21 (a cloud turn reading only the runs that changed, a PII refusal that says what and where, a cancel that closes its approvals in every window) is in [the core changelog](/docs/core/changelog). igni-core 1.0.23 and 1.0.24 followed on their own, for igni in a Fleet VM.

## igni app 1.0.26

1.0.26 installs `igni-core==1.0.26`. The release notes are [docs/releases/v1.0.26.md](https://github.com/ignite-ember/igni-app/blob/v1.0.32/docs/releases/v1.0.26.md).

- **Unchecked in the mode picker.** Every tool call runs with no check at all. The mode chip is filled in the danger colour while it is on. It works only where the organisation allows it, or on a desktop with no organisation; a refused switch of any mode now says why.
- **A blocked workspace says whose action it needs:** *"Your workspace needs an action by your administrator"*, followed by the gateway's own sentence. A cloud refusal keeps its whole reason.
- **The sidebar keeps every folder's chats** after you switch the working folder.

## igni app 1.0.27, 1.0.28 and 1.0.29

The app itself did not change in these three; each moves it to the igni-core of the same version. The release notes are [docs/releases/v1.0.27.md](https://github.com/ignite-ember/igni-app/blob/v1.0.32/docs/releases/v1.0.27.md), [docs/releases/v1.0.28.md](https://github.com/ignite-ember/igni-app/blob/v1.0.32/docs/releases/v1.0.28.md) and [docs/releases/v1.0.29.md](https://github.com/ignite-ember/igni-app/blob/v1.0.32/docs/releases/v1.0.29.md), and what changed is in [the core changelog](/docs/core/changelog).

## igni app 1.0.30

1.0.30 installs `igni-core==1.0.30`. The release notes are [docs/releases/v1.0.30.md](https://github.com/ignite-ember/igni-app/blob/v1.0.32/docs/releases/v1.0.30.md).

- **Edit a paused call before allowing it.** Its arguments become fields, and **Allow with changes** runs the call with them. If igni refuses the edit, the card says why and waits again.
- **Scheduled tasks are made and changed in the app:** a prompt or a workflow, in words or as cron, with a time zone, retries, the approvals mode and the secrets its runs may use.
- **A workflow's next run can pick its secrets too.**
- **The mode chip says what locks a mode**, a group's policy or the organisation's settings, and shows a refused switch under the composer.

## igni app 1.0.32

1.0.32 is the current release, and installs `igni-core==1.0.32`. The release notes are [docs/releases/v1.0.32.md](https://github.com/ignite-ember/igni-app/blob/v1.0.32/docs/releases/v1.0.32.md).

- **Pick a cloud space.** Where your organisation lets you keep more than one, the app lists them under Cloud, opens the one you pick, and makes, renames or deletes one. It needs igni server 0.21.0. See [This computer or the cloud](/docs/app/installing-igni#this-computer-or-the-cloud).
- **A notification for a new ask** when igni is not in front.
- **Asks that need a signature point to your phone**, since only a decision signed there allows them.
- **Closing the app while igni is still starting** stops its backend too.

The backend side of 1.0.32 is in [the core changelog](/docs/core/changelog).

## Upgrading

An installed app updates itself (from any earlier release straight to 1.0.32): the updater reads `latest.json`, and the installed app checks the payload's minisign signature against the public key it ships with. A `.deb` or `.rpm` install is upgraded by installing the new package over the old. Your settings, sessions and connections live in the backend, which is upgraded to the app's own igni-core version with it.

## Where to go next

- **[Installing igni](/docs/app/installing-igni)** — the install commands, per platform.
- **[Your first session](/docs/app/your-first-session)** — one run, from an empty terminal to a finished task.
- **[The core changelog](/docs/core/changelog)** — the backend, the `igni` command and the decisions service.
