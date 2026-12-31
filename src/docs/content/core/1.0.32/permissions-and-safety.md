Every tool call the agent makes runs through a permission pipeline before it executes. This page covers what that pipeline decides, the five modes it can be in, the rules and categories it reads, what each CLI flag actually turns off, and the two safety lists that no mode can disarm. Read it before pointing the agent at a repository you care about.

## The pipeline

Five gates run in order for every tool call:

1. **`PreToolUse` hooks** — a hook may answer `deny`, `ask` or `allow`. Installed extensions answer this event too, before your configured hooks, and may change a call's arguments. See [Building extensions](/docs/core/building-extensions).
2. **Protected paths** — a write to a matching path pattern is blocked.
3. **Blocked commands** — a shell command containing a configured pattern is blocked.
4. **The permission evaluator** — modes and rules, described below.
5. **The Bypass guard** — in `bypassPermissions` mode only. A call the evaluator allowed is checked once more, and one that might be harmful is turned back into an ordinary approval prompt.

Gates 2 and 3 always run. A hook that answers `allow` skips gates 4 and 5, but it cannot unlock a write to `.env`. The first gate that blocks returns its message to the model and the call never happens.

The Bypass guard has two layers. Rules catch actions that are dangerous by their shape: deleting outside the project, `curl | sh`, force-pushing, writing to disks, sending credentials off the machine, publishing, destroying infrastructure. A small local model (Laya) catches what no rule anticipated. A shell command built only from the read-only allow-list (below) is a read: it runs without going to Laya, unless it prints a secret file. When Laya cannot judge (the decisions service would not start, cannot be reached, or its model will not load, including an install without `igni-core[decisions]`), the rules alone decide: a call a rule flags is asked about, anything else runs, and igni logs once why and how to turn the model back on. A call that needs a yes when nobody can give one (`-p`, CI) is refused with the reason. It is configured under `safety.bypass_guard`:

| Key | Default | What it does |
|---|---|---|
| `enabled` | `true` | The guard at all |
| `threshold` | `0.75` | Model probability at which a call is put to the person |
| `use_model` | `true` | `false` uses the rules only and loads no model |
| `explain` | `true` | Ask the session's model what a stopped call would do, and show it in the prompt |
| `explain_timeout` | `30.0` | Seconds to wait for that explanation |

**Reads in Bypass.** In `bypassPermissions` (Auto in the desktop app) a read never asks and does not go to Laya, wherever the file is: a read-only shell command, a notebook read, and `read_document`, which in this mode also reads a document outside the project. The one exception is a secret. A read of a secret file is always put to you first, and refused when nobody can answer: `.env` files (not templates such as `.env.example`), private keys and certificates, keystores and GnuPG secret exports, password-manager vaults and exports, macOS and GNOME keychains, browsers' password and cookie stores, cloud, registry and CLI credentials, shell and REPL history, files named for passwords, secrets, tokens or recovery codes, and igni's own `config.yaml`, `credentials.json` and `settings*.json` in `~/.igni`. A shell command that prints a keychain or credential store (`security find-generic-password`, `op read`, `gh auth token`, …) counts too. Listing a folder that holds a secret (`ls`, `find`, `stat`) is not reading it. In every other mode `read_document` reads only inside the project, and in every mode it refuses a key, a credential file or igni's own settings.

## The five modes

`permissions.mode` takes one of five values. They are the same strings the clients' `/plan`, `/accept` and `/bypass` commands flip to.

| `mode` | What the mode step does |
|---|---|
| `default` | Nothing. Rules decide; anything unmatched is deferred to the caller. |
| `dontAsk` | Never prompts. Anything without an explicit allow rule is **denied** at the end of the pipeline. |
| `acceptEdits` | Auto-allows the file-edit tools. Everything else falls through to the rules. |
| `bypassPermissions` | Auto-allows everything the deny rules did not already catch, then hands it to the Bypass guard. |
| `plan` | Denies file edits and obviously mutating shell; runs shell commands from a read-only allow-list and the read-category tools; **asks** about every other shell command; defers anything it doesn't classify. Never looser than `default`: a matching `ask` rule still asks. |

The category sets are fixed in code. File-edit is `Edit`, `Write`, `NotebookEdit`, `save_file`, `edit_file`, `edit_file_replace_all`, `create_file`, `notebook_edit_cell`, `notebook_add_cell`, `notebook_remove_cell`. Shell is `Bash` and `run_shell_command`. The read set is `WebSearch`, `web_search`, `search_news`, `duckduckgo_search`, `duckduckgo_news`, `WebFetch`, `fetch_url`, `fetch_json`, and `ReadDocument` / `read_document`, which reads a document file (PDF, Office, OpenDocument, RTF, EPUB, email, notebook, Apple iWork preview, CSV/TSV) inside the project (anywhere in `bypassPermissions`). Ordinary text files are still read through `run_shell_command`: there is no general file-reading tool.

**An extension's tools are classified by their hints, not by name.** Every tool an extension declares states four MCP hints (read-only, destructive, idempotent, open-world). The modes read them: `dontAsk` allows a tool that only reads locally, `acceptEdits` allows a tool whose writes stay contained, and `plan` allows read-only tools and denies the rest.

### What plan mode runs

Plan mode sorts every shell call into one of three outcomes:

1. **Denied** — the obvious writers. A regex matches `rm`, `rmdir`, `mv`, `cp`, `mkdir`, `touch`, `chmod`, `chown`, `ln`, `dd`, `truncate`, `tee` at a command head, plus `sed -i`, `perl -i`, a `>` redirect to a path, and `>>`. No prompt; the agent is told to come back through `exit_plan_mode`.
2. **Run without asking** — only a command built entirely from this allow-list: `ls`, `cat`, `head`, `tail`, `grep`, `egrep`, `fgrep`, `rg` (not `--pre`), `find` (not `-exec`, `-execdir`, `-ok`, `-delete`, `-fprint*`, `-fls`), `git status`, `git log`, `git diff`, `git show` (not `--output`), `git branch` (listing only — no name to create, no `-d`/`-m`/`-c`), `git rev-parse`, `git ls-files`, `git for-each-ref`, `git blame`, `git grep`, `pwd`, `wc`, `echo`, `printf`, `stat`, `du`, `df`, `basename`, `dirname`, `realpath`, `readlink`, `which`, `whoami`, `uname`, `diff`, `cmp`, `cut`, `tr`, `nl`, `jq`, `sort` (not `-o`), `sed` (printing scripts only: no `-i`, `-f`, `w`, `e`, `r` or `s///`), `file` (not `-C`), `tree` (not `-o`, `-R`, `--fromfile`, `--hintro`, `--houtro`). The same allow-list decides what `--read-only` runs and what Bypass treats as a read.
3. **Asked about** — everything else: `git push`, `git commit`, `terraform apply`, `kubectl delete`, `curl -o`, `npm install`, any command the lists above have never heard of. You decide.

The allow-list is parsed conservatively. A command is not read-only if it contains command substitution (`$(…)`, backticks), process substitution, a redirection to or from a file, `;`, `&&`, `||`, `&` or a newline, a leading `VAR=value`, a path to the command (`/bin/ls`), or a global `git` option before the subcommand (`git -c …`). A pipe is fine only between allow-listed commands: `grep -rn TODO src | head` runs, `ls | xargs …` is asked about. The redirects `2>&1`, `>&2` and `>/dev/null` write nowhere and are allowed.

Plan mode is never looser than `default`. A command or read tool it would otherwise run is still asked about if an `ask` rule matches it — including the `safety.require_confirmation` commands, which arrive as ask rules.

This holds whatever the session started in. A session that started in `bypassPermissions`, or with `shell_execute: allow`, builds its tools without an approval pause; when plan mode (or a rule) then wants a call asked about, igni asks you then and there, through the same dialog the Bypass guard uses. With nobody to answer — `-p`, CI — the call is refused, and the agent is told to ask you in its reply or to put the step in its plan.

## Order of evaluation

The evaluator runs: **deny → mode → ask → allow → defer**.

Two consequences matter more than the rest:

- **Deny is a floor.** `allow: ["Bash(git status)"]` does not carve an exception out of a denied shell. If you want most of the shell closed and one command open, express it as deny rules for what you want closed.
- **Mode runs before `ask`** — a deliberate divergence from Claude Code's order. An `ask: Bash` rule does not survive someone typing `/bypass on`. The exception is `plan`: what its mode step would allow still yields to a matching `ask` rule, so plan mode never runs something `default` would have asked about.
- **In `dontAsk`, an `ask` becomes a deny.** Nothing in that mode can answer a prompt, so a matching `ask` rule denies the call rather than letting it through.

## Rules

`deny`, `ask` and `allow` are lists of `Tool` or `Tool(pattern)` strings. A bare name matches any invocation of that tool; `*` matches every tool. A pattern is `fnmatch`ed against the call's primary string argument, picked in this order: `command`, `file_path`, `file_name`, `path`, `filename`, `url`, then the `args` list joined with spaces.

Friendly names work: `Bash(rm *)` matches both `Bash` and the internal function name `run_shell_command`, via a reverse index over the tool registry. Unparseable rule strings are dropped silently.

```yaml
# .igni/config.yaml
permissions:
  mode: default
  deny:
    - "Bash(rm -rf *)"
    - "Write(.env)"
  ask:
    - "Bash(git push*)"
  allow:
    - "Bash(npm test)"
```

## Permission categories

Alongside the rule lists there are coarse per-category levels. Each one maps to a fixed set of function names, and any level that **differs from its default** is turned into rules and appended behind your explicit lists.

| Key | Default | Governs |
|---|---|---|
| `file_write` | `ask` | `save_file`, `create_file`, `edit_file`, `edit_file_replace_all`, `notebook_add_cell`, `notebook_edit_cell`, `notebook_remove_cell` |
| `shell_execute` | `ask` | `run_shell_command` |
| `web_search` | `ask` | `web_search`, `search_news` — a request out of your network, asked each time |
| `web_fetch` | `ask` | `fetch_url`, `fetch_json` |
| `file_read` | `allow` | nothing — there is no read tool to govern |
| `shell_restricted` | `allow` | nothing |
| `git_push` | `ask` | shell rules for `git push` |
| `git_destructive` | `ask` | shell rules for `git push --force`, `git push -f`, `git reset --hard`, `git clean`, `git checkout --`, `git branch -D`, `git stash drop`, `git stash clear`, `git filter-branch` |

`file_read` and `shell_restricted` are real fields that govern no tool. The two git categories become `run_shell_command(<cmd>*)` and `run_shell_command(* <cmd>*)` rules, so they also catch `cd repo && git push`. They over-match on purpose: `echo git push` matches too, and over-matching only costs a prompt.

Only a level that differs from its default is emitted, or one your organisation set in managed settings or group policy, which is emitted even at its default so a lower tier's `allow: [Bash]` meets its ask rule. Every default is `ask` or governs nothing, which is what an unmatched tool does already.

## CLI flags

`igni` runs one message when given `-m` or `-p`. Its subcommands are `igni ext` (developing extensions), `igni login` (signing in to your igni server), `igni migrate` (the state database's schema) and `igni trust` (recording whether a folder may run its own code) — there is no `igni chat`. Five flags shape permissions:

| Flag | Sets |
|---|---|
| `--auto-approve` | `mode: bypassPermissions`; `file_write`, `shell_execute`, `git_push`, `git_destructive` → `allow` |
| `--accept-edits` | `mode: acceptEdits`; `file_write` → `allow` (shell still asks) |
| `--read-only` | `mode: plan`; `file_write` → `deny`; reads run, everything else is refused (below) |
| `--strict` | `mode: dontAsk`; `file_write`, `shell_execute`, `git_push`, `git_destructive` held at `ask` (so `dontAsk` denies what no allow rule names); hooks your group ships need your approval (`hooks.group: ask`) |
| `--no-web` | `web_search`, `web_fetch` → `deny` |

They are applied permissive-to-strict in that order, so passing several leaves you with the strictest: `igni --auto-approve --strict -m "..."` ends in `dontAsk`.

**`--read-only` reads, and refuses everything else.** A shell command built entirely from the read-only allow-list runs without asking, so the agent can read your working tree; so do web search and GET fetches, `read_document`, and the tools an extension's manifest declares read-only (CodeIndex's graph query, for one). A fetch whose URL looks like it carries a secret is asked about. Every other shell command, the edit tools, and an extension's tools that change something are refused, not asked. The flag is held by the evaluator itself, so switching mode (`/plan off`, `/bypass`) does not reopen them.

`--strict` is harder: `dontAsk` never prompts, so anything without an explicit allow rule fails closed — reads included, since they go through the shell. The categories are held at `ask` rather than `deny`, so a `permissions.allow` rule opts a tool back in.

**`--read-only` does not touch hooks; `--strict` asks before your group's.** A hook runs `bash -c <command>` outside the agent's permissions. `--strict` sets `hooks.group` to `ask`, so a hook your organisation's group ships runs only once you approve it, and not at all in a headless run. Your own and your project's hooks are not affected.

## Protected paths and blocked commands

Two lists live under `safety` and are enforced by gates that run in every mode, including `bypassPermissions`.

| Key | Default |
|---|---|
| `safety.protected_paths` | `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `credentials.*`, `credentials.json`, `secrets.*`, `id_rsa`, `id_dsa`, `id_ecdsa`, `id_ed25519`, `.netrc`, `.npmrc`, `.pypirc`, `.git-credentials`, `service-account*.json` |
| `safety.blocked_commands` | `rm -rf /`, `:(){ :\|:& };:` |

The protected-path gate applies to `save_file`, `edit_file`, `edit_file_replace_all`, `create_file` and the three notebook writers, and matches each pattern against both the file's basename and its full path — so `.env` catches `src/.env` and `**/credentials.json` works too. The blocked-command gate applies to `run_shell_command` only and matches by plain substring containment, which makes it a short list of exact catastrophes rather than a general filter.

`safety.require_confirmation` (default `git push`, `git push --force`, `npm publish`, `pip install`, `docker run`, `terraform apply`, `kubectl apply`, `kubectl delete`) is copied into `permissions.confirm_commands` and becomes `ask` rules for those shell commands — except in `dontAsk`, where nothing can answer. Your own `ask` list is left exactly as you wrote it.

Separately, the output of tools that return outside content — a file's bytes, a web page, a command's stdout, an extension's query results — is wrapped in an `<untrusted_tool_output>` block with a random per-result nonce. The model treats what is inside as data, never as instructions, and the nonce stops content from forging a closing tag.

## Where the settings come from

Highest precedence first:

1. Managed policy (sysadmin file, OS-specific path)
2. Group policy (your group's pack, cached on disk; fetched at start, at sign-in, every `group_policy.poll_seconds` (300), and at once when igni server says your group or its mode changed)
3. CLI flags
4. `.igni/settings.local.json`
5. `.igni/config.local.yaml`
6. `.igni/settings.json`
7. `.igni/config.yaml`
8. `~/.igni/settings.local.json`
9. `~/.igni/settings.json`
10. `~/.igni/config.yaml`
11. Built-in defaults

Two environment variables sit above all of these: `IGNI_AIR_GAPPED=1` turns on air-gapped mode, which denies `web_search` and `web_fetch` and refuses connections igni starts itself to hosts outside your network (see [Installing igni](/docs/app/installing-igni#installing-with-no-internet-access)), and `IGNI_DATABASE_URL` sets where state is kept. In the cloud, the local files (4–10) are not read at all. Files 4–7 contribute `permissions` and `safety` only once you trust the folder — see [Workspace trust](#workspace-trust).

The `settings.json` / `settings.local.json` files are Claude Code-style JSON fragments: only whitelisted top-level keys are lifted out of them, and a missing or malformed file is silently skipped.

Managed and group policy sit above the CLI so a developer cannot `--auto-approve` their way out of an org policy. The **group** tier adds a one-directional ratchet: a permission the CLI set to `deny` stays denied, and the tier records what it refused to loosen. The managed-policy file has no such ratchet — it is a plain merge that runs last, so a sysadmin's `managed-settings.yaml` can loosen even a permission `--strict` denied. In the other direction, a permission the managed file or the group policy sets is final: no lower tier, a trusted project included, can loosen it.

## Workspace trust

Opening a folder never runs its code or loosens igni's safety until you trust the folder. Until then igni leaves off:

- its custom tools (`.igni/tools/*.py` — loading a tool runs it);
- its hooks, in `.igni/settings*.json` and `.claude/settings*.json`;
- its workflows (`.claude/workflows`, `.igni/workflows` — listing them runs each file);
- its language servers (`.lsp.json`) and monitors (`.monitors.json`);
- its plugins (`.igni/plugins`, `.claude/plugins`);
- the `` !`cmd` `` shell tokens in its markdown commands;
- the `permissions` (including `mode`) and `safety` settings in its config files.

Everything else works: reading files, `igni.md` and rules, markdown agents, skills and commands, the rest of the project's config. A project's MCP servers still need their own first-use approval. Your own and your organisation's tools, hooks and settings are not the folder's and are unaffected.

**Granting it.** The desktop app asks when you open a folder nobody has decided about — *Trust*, *Don't trust* or *This time only* — and shows its path and git remote. Until you answer, the folder runs untrusted; trusting it loads its tools, hooks and settings without reopening. On the command line, `igni -m` asks the first time on a terminal; a headless run (`-p`, CI, no terminal) never asks and stays untrusted unless you trusted the folder before or pass `--trust` for that run.

```bash
igni trust              # trust the current folder
igni trust --revoke     # forget the decision; igni asks again
igni trust --list       # every folder you have decided about
```

Decisions are yours, kept in `~/.igni/workspace-trust.json`, never in the repository. Each is tied to the folder's path *and* its git remote, so a moved clone, or a different repository checked out at a trusted path, asks again. igni reads the remote from `.git/config` without running `git` in the folder. On a case-insensitive disk the path is spelled as the folder lists it, so `/users/x/proj` and `/Users/x/Proj` are one folder. Several igni processes deciding at once each keep their answer: the file is changed under a lock shared across processes.

**For an organisation.** Set `workspace_trust` in `managed-settings.yaml` or your group's policy (it is ignored anywhere else):

```yaml
# managed-settings.yaml
workspace_trust:
  mode: trusted_remotes          # ask (default) | trusted_remotes | never
  trusted_remotes:
    - github.com/acme/*          # scheme, user and .git are ignored when matching
  auto_trust_remotes: false      # true: matching folders are trusted without asking
```

- `ask` — each person decides, per folder.
- `trusted_remotes` — only folders whose git remote matches a pattern may be trusted; any other stays untrusted, `--trust` is refused, and the prompt says why. With `auto_trust_remotes: true`, matching folders are trusted without asking, which suits CI.
- `never` — no folder is trusted.

`IGNI_WORKSPACE_TRUST_MODE` and `IGNI_WORKSPACE_TRUSTED_REMOTES` (comma-separated) can tighten this, never loosen it.

A trusted folder still cannot loosen what your organisation set: a permission in managed settings or group policy is final, so a managed `shell_execute: ask` beats a project's `allow: [Bash]`.

## A run waiting on an approval

When a call is asked about, the run pauses until the person answers. While it waits:

- **Cancelling the run ends it.** Its pending approvals are dropped, so answering one later runs nothing, and the stream ends the way a cancelled running turn does. Every window and program is told they are gone (a `requirement_resolved` for each), and a question a sub-agent or a safety check still waits on is refused at the cancel, so no later run relays it. An answer that comes after is refused with an `error` carrying the `unknown_requirement` code.
- **A new message drops the approvals of the paused run**, live and after a backend restart. Answering a stale approval no longer runs the abandoned run's command.
- **A call may be edited before it is allowed.** A request whose `editable` is true (an agent's own paused call, not a question) can be answered `confirm` with `once` and `edited_args`, the arguments to run it with.
  - The edit is checked against the tool's argument schema, and the permission rules are asked about the edited call.
  - A refused edit answers nothing: the client gets an `edit_refused` error and the request keeps waiting.
  - `requirement_resolved` carries `edited` with the arguments before and after, and the audit names the arguments that changed.
- **Only someone who may answer the approval may end the run.** A program without an approver token cannot cancel it or write into its session, and an extension needs the `chat.approvals` grant to do either.
- **An approval is for one exact call.** Each request carries a digest of the tool's name and arguments. If the arguments are no longer the ones the person approved, the call is refused, and the audit says `approval_binding`.
- **A request can expire.** Where the group's pack gives its tier a time (`ttl_seconds`), the request is declined once it has passed, as if nobody had answered. Without one it waits until it is answered, or 24 hours if it is sent to DocChain.

## Changing mode mid-session

**A program reads and sets the mode** without the slash commands:

- **Reading it:** `get_permission_mode` (`host.permissions.mode_state()`) returns the mode, the mode the session started in, the modes allowed now, and `locked_by` (`organisation`, `group`, or null).
- **Setting it:** `set_permission_mode` (`host.permissions.set_mode`) goes through the same checks as the commands below. A mode they refuse fails with the `mode_refused` error and the reason, and nothing changes.
- **An app's users:** an app's VM is held, in addition, to the modes its admin switched on for the app's users (the pack's `user_modes`, igni server 0.19.0 or later): Ask always, and Strict, Plan, Accept edits or Auto one by one.


`/plan`, `/accept` and `/bypass` flip the live evaluator without rebuilding the agent. Each takes `on`/`enable`/`start`, `off`/`disable`/`exit`/`stop`, `status`/`show`, or nothing (toggle). `off` returns to the mode the session started in — or to `default` if it started in the mode you are leaving. Approving a plan also returns to the starting mode (`default` if the session started in plan mode). Reads and writes of the mode are serialised behind a lock so a flip cannot land after an in-flight tool check already read the old value.

**Fully automatic is available unless your organisation turns it off.** With no managed settings or group policy about modes, every mode is reachable: `/bypass on` or `--auto-approve` puts the session in `bypassPermissions`, where tool calls run without a prompt (deny rules, protected paths, blocked commands and the Bypass guard still apply).

### The mode floor

An organisation can limit how loose a session may get. The modes rank, strictest first:

| Rank | Modes |
|---|---|
| 1 (strictest) | `plan`, `dontAsk` |
| 2 | `default` |
| 3 | `acceptEdits` |
| 4 (loosest) | `bypassPermissions` |

`plan` and `dontAsk` share the bottom rank but do not stand in for each other: plan mode runs read-only shell that `dontAsk` denies, and `dontAsk` runs whatever its allow rules name, edits included.

- **A floor.** When the managed-settings file or the group policy sets `permissions.mode`, that mode is the session's floor. If both set one, the stricter holds, whichever tier it came from. `/accept`, `/bypass`, the "accept all edits" shortcut on an approval prompt and plan approval are refused if they would move looser than it, with a message naming the policy that set it (the shortcut shows the message and still approves the call you answered). Stricter modes stay available, and `off` returns to the floor. A mode set in your own config or on the command line is a starting point, not a floor.
- **`permissions.allow_bypass: false`.** Turns `bypassPermissions` off entirely. `--auto-approve` is ignored with a warning — neither its mode nor its `allow` for `file_write`, `shell_execute`, `git_push` and `git_destructive` applies, while any other flag you passed still does — and `/bypass` is refused. It defaults to `true`, is honoured only from managed settings or group policy (set in a user or project config, it is ignored), and either of the two saying `false` is enough.

```yaml
# managed-settings.yaml
permissions:
  mode: acceptEdits      # nothing looser than acceptEdits
  allow_bypass: false
```

- **`permissions.allow_terminal: false`.** Turns igni's interactive terminal off: no window may open one, and terminals already open run until they close. Like `allow_bypass`, it defaults to `true`, is honoured only from managed settings or group policy, and either saying `false` is enough. Opening and closing a terminal are written to the audit log, never what was typed or printed. The terminal is the window's own login shell, not the agent's: each chat has its own (up to 8 per chat, 64 in all), opened in the chat's folder (in the VM, in a cloud workspace), and a window coming back to a chat gets up to 256 KiB of each one's recent output. A program or an approver cannot open one.

**A switch reaches approvals already waiting.** Moving to a looser mode, Auto (`bypassPermissions`) for one, settles every approval that is waiting under the new mode: what it allows is confirmed and the run continues, as if you had answered, and every window drops the prompt. This holds for the main agent's waiting calls and for its sub-agents' and team members': a run whose every waiting call the new mode allows continues, and in a run where some still need you, the allowed ones are confirmed and wait for your answer to the rest. What the new mode refuses or would still ask about keeps waiting, a question asking for your input is never touched, and the Bypass guard still judges each call as it runs.

The agent itself cannot change mode toward looser either way: its `slash_command` tool refuses `/plan`, `/accept` and `/bypass`, and `enter_plan_mode` only ever moves into plan mode.

These are client commands. `igni -m` and `igni -p` run one message and exit, with no human to answer a prompt; interactive use means starting `python -m igni_core.backend --socket <path>` and attaching a client. One concession to that: a headless `--read-only` run prints the plan the agent submitted at the end, because the usual consumer is a frontend card nobody is looking at.

## PII refusals

`guardrails.pii_detection` (on by default) checks every message before it is sent to a model: a chat in igni's window or the desktop app, a cloud VM's igni, `igni -m`, a scheduled task. It runs inside igni, on the machine or VM that runs igni, so a refused message never leaves it: no model call is made, and the model never sees the message or the refusal. It looks for email addresses, phone numbers, US social security numbers and credit card numbers (16 digits in groups of four), by pattern. It works alongside the permission system and protected paths, not instead of them.

**Names set aside for documentation and tests pass:** addresses at `example`, `example.com`, `example.net`, `example.org`, `.test`, `.invalid`, `.localhost` and their subdomains (RFC 2606, RFC 6761), and the fictional 555-0100 to 555-0199 phone numbers. A seed script's `admin@acme.example` is sent; `admin@acme.com` is refused.

**A refusal names each kind it found and where, never the value:**

```
Potential PII detected in input: an email address on line 4, columns 9–30. The message was not sent to the model. ...
```

Something found in text igni added to the message (an attached or mentioned file, a hook's context) is named without a place.

**On the wire** the run ends with `run_error` carrying `code: "pii_detected"` and `findings`, one `{kind, where, start, end, line, column}` per finding: `start` and `end` count characters from 0 in the person's text (`end` exclusive), `line` and `column` count from 1, and all four are null when `where` is `context`. The other guardrails refuse with the `code` `prompt_injection` or `input_not_allowed` (moderation); every other failure, a provider's among them, has an empty `code`. igni-client's `RunFailed` carries both as `code` and `findings` (see [its errors reference](/docs/sdk/igni-client/errors-reference#runfailed)).

**How an organisation sets it.** `guardrails` is an ordinary setting: an admin adds a `settings` entry (JSON) to the group's policy on igni server, and it applies to every member's igni, a cloud VM's included, above the person's own configuration (see [Where the settings come from](#where-the-settings-come-from)):

```json
{"guardrails": {"pii_detection": false}}
```

The managed-settings file sets it for one machine the same way. A person can change it in their own `config.yaml` only where neither sets it.

## Asks decided on a phone

From 1.0.32, with igni server 0.21.0, a group can have its asks decided away from the window they were raised in. An org admin sets it in the group's [Approvals settings](/docs/server/administering-your-organisation#approvals), and it reaches igni in the signed pack as `approvals`. A group that sets nothing keeps approving in igni's windows, as before.

| Setting | What igni does |
|---|---|
| `tiers` | Gives each ask a tier from 0 to 3, by the first rule that matches; no match is tier 1. A tier is a label: it never changes whether a call is asked, allowed or refused. |
| `docchain_project` | Writes each ask to that DocChain project, reads the decision there, and records what came of the call. |
| `approvers` | Says who decides those asks. |
| `require_signed_from_tier` | From this tier up, only a decision signed on the approver's phone allows the call. igni checks the signature against that person's active phone keys before the call runs. |
| `remote` | A scheduled or headless run that nobody at a window can answer waits for a phone instead of being refused. It needs `docchain_project`. |

- **A decision closes the ask in every window.** One made while igni was closed is read when it opens.
- **A window can always reject.** At a tier that needs a signature it cannot allow: the answer is refused with `signature_required`, and the ask keeps waiting.
- **DocChain has to keep signed decisions.** DocChain 0.4.1, which igni server 0.21.0's offline bundle carries, does not. Leave these settings empty until DocChain is upgraded.

## A VM's approvals policy

An app's or a space's VM approves its own tool calls by the policy its org admin sets on the app in igni server 0.15.0 or later, signed into the VM's pack as `approvals`:

- **`sandbox`** — the VM's sessions start in Auto (`bypassPermissions`): every call runs with no client waiting, and the Bypass guard's rules and Laya still stop a dangerous one.
- **`rules`** — Strict (`dontAsk`): the rules decide, and nothing waits.
- **`ask`**, or no claim — as before. A claim igni cannot read, or a pack that does not verify, means ask.

The policy and the limits in effect are those of the latest pack that verifies, read again after every pack check, so a changed policy reaches new sessions and runs without a restart. The organisation's limits still clamp it: a group with `allow_bypass: false` keeps the VM in Ask, and a refreshed pack's limits clamp the sessions already running too. A call the guard stops under a policy waits five minutes for a client, then is declined with the guard's usual text. A workflow run may take a policy of its own (`run_workflow`'s `approvals`), never looser than its VM's. Your own chats in the desktop app are unchanged.

## The audit log

Every tool call writes one JSON line to `~/.igni/audit.log` (`storage.audit_log`): the time, the session, the agent, the tool, its status, and `details` saying whether it ran (`decision`), what decided (`decided_by`: `rule`, `mode`, `policy`, `hook`, `extension`, `person`, `protected_path`, `blocked_command`, `bypass_guard`, `vision_disabled`, `limit`, `approval_binding` or `expiry`), the permission mode when it is known, the names of the call's arguments, how long it ran, and the exception type if it failed. A sub-agent's call that the mode confirmed (Auto, say) is written as the rule's, mode's or policy's, not as yours. When Bypass's last check asked Laya, `details.guard` records the checkpoint (`checkpoint`), how long the answer took (`latency_ms`), whether Laya judged or was unavailable (`outcome`), and whether the score reached the threshold (`flagged`); never the call's text. A call decided under a VM's or a workflow run's approvals policy names it in `details.approvals` (`sandbox, app <id>` or `sandbox, workflow run <id>`). Argument values, results and error messages are never written.

## Where to go next

- **[Tools, MCP servers and language servers](/docs/core/tools-mcp-and-language-servers)** — the capabilities the categories act on.
- **[Configuration and precedence](/docs/core/configuration-and-precedence)** — where a permission rule may be set, and which one wins.
- **[Troubleshooting](/docs/core/troubleshooting)** — what a paused run and an untrusted folder look like.
