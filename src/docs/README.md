# Documentation: per package, per version

This directory holds the site's documentation. It is all per-package and
per-version; how a package's content gets here is one of three ways:

- **Hand-written docs** (`content/`, indexed by `docsManifest.ts`) — the
  packages `core`, `app`, `artifacts`, `codeindex`. Authored here and frozen per
  release with `snapshot` (below).
- **Generated-next-to-code docs** — authored in the package's own repository and
  copied in with `scripts/sync-docs.mjs`, so a release produces its own snapshot
  with no hand-typed version folder:
  - **`server`** (`content/server/`, still indexed by `docsManifest.ts`) is
    generated in igni-server (`make docs-site`) and copied in; it lands in the
    same hand-written layout the site renders, so nothing downstream changed.
    This was the Phase 3 pilot — `server` left the hand-written group above.
  - **`fleet`** (`content/fleet/`, still indexed by `docsManifest.ts`) is
    generated in igni__cloudvm (`python3 tools/site_docs.py`; its default branch
    is `master`) and copied in the same way — the second package to move next to
    its code. Fleet versions on its own cadence, so its generator stamps the
    whole version (`0.1.2`), not a minor series.
  - **The SDK** (`sdk/<version>/`, indexed by `sdkManifest.ts`) is generated in
    igni-sdk and copied in, one snapshot per release. The six packages are
    released together, so the whole SDK has one version axis: the version every
    package carries in the snapshot's `index.json` names its folder.

## Layout

```
content/<package>/<version>/<slug>.md
```

e.g. `content/server/0.8/self-hosting-the-server.md`. Each `<version>`
folder is a snapshot; `PACKAGES[i].versions` in `docsManifest.ts` lists a
package's released versions, newest first, and `versions[0]` is "latest".

How `<version>` is granulated is the package's own choice. The hand-written
packages snapshot **per patch** (an immutable folder per release, never edited
again). The server snapshots **per minor series** (`0.8`, not `0.8.0`): a patch
release re-generates the same `0.8` folder with the current content — the
series is the stable address, and the prose inside names the exact release
(e.g. 0.8.1). The folder name is whatever the package's generator stamps; this
repository only copies it.

## URLs

| URL | Resolves to |
|---|---|
| `/docs/<package>` | the landing at **latest** (canonical) |
| `/docs/<package>/<version>` | the landing pinned to that version |
| `/docs/<package>/latest` | alias that always follows the newest |
| `/docs/<package>/<slug>` | an article at **latest** (canonical) |
| `/docs/<package>/<version>/<slug>` | an article pinned to that version |
| `/docs/<package>/latest/<slug>` | the alias form |

The SDK has one version for all six packages, so its version segment comes
right after `sdk`, before the package:

| URL | Resolves to |
|---|---|
| `/docs/sdk` | the SDK landing at **latest** (canonical) |
| `/docs/sdk/<package>[/<page>]` | a package's overview / a page at **latest** (canonical) |
| `/docs/sdk/<version>` | the SDK landing pinned to that release, e.g. `/docs/sdk/0.2.1` |
| `/docs/sdk/<version>/<package>[/<page>]` | an overview / a page pinned to that release |
| `/docs/sdk/latest[/<package>[/<page>]]` | the alias form |

`/docs/sdk/<seg>` and `/docs/sdk/<seg>/<page>` are told apart by the SDK's
version list (`src/pages/SdkRoutes.tsx`): a package name never looks like a
version. On a pinned past release the sidebar, prev/next, search and the
pages' own `/docs/sdk/...` links stay in that release, and a page the release
did not have is "Page not found", as an article missing from an older version
of a documentation package is. Both use the same selector and banner
(`VersionSelector.tsx`).

The version-less (canonical) form is what the nav, the in-article links and
the sitemap use, so a bookmark keeps working across releases. The retired
Phase-1 `/docs/<slug>` URLs still redirect to the canonical latest path.

Only the **latest** (canonical) pages are in `public/sitemap.xml`. Pinned
old-version URLs are deliberately excluded from the sitemap — a crawler
should index "the server docs", not every historical snapshot — but each
still gets a bucket object (`scripts/site-routes.mjs`) so a customer's deep
link to an old version serves `index.html` rather than 404ing.

## Adding a version at release time

### A hand-written package (core, app, …)

When, say, igni core 1.1.0 ships:

1. **Freeze the snapshot.** Copy the current latest folder to the new version:

   ```
   node scripts/sync-docs.mjs core snapshot 1.1.0
   ```

   This copies `content/core/1.0.5/` → `content/core/1.1.0/` (refusing to
   overwrite an existing snapshot — they are immutable).

2. **Edit the new folder** for the release: update the prose, the version
   strings, add a changelog entry. The old `1.0.5/` folder is left untouched.

3. **Prepend the version** in `docsManifest.ts`:
   `versions: ['1.1.0', '1.0.5']`. `1.1.0` becomes "latest".

4. **Regenerate the sitemap and bucket objects:**

   ```
   npm run sitemap          # public/sitemap.xml (latest pages)
   node scripts/site-routes.mjs   # the object list the deploy uploads
   ```

5. `npm test` and `npm run build` check everything is wired (the sitemap
   matches, every URL has an object, every link resolves).

### A generated-next-to-code package (server, fleet)

The server docs are **not** snapshotted by hand — there is no `snapshot` step for
them, and `sync-docs.mjs server snapshot …` refuses. The source lives in
igni-server under `docs/site-src/`, and a release stamps its own version folder.
The server snapshots **per minor series**: the generator stamps the app
version's `major.minor` (so 0.8.0 and 0.8.1 both land in `docs/site/server/0.8/`).

**A patch release (e.g. 0.8.0 → 0.8.1).** In igni-server, bump the version and
edit the articles under `docs/site-src/`, then `make docs-site` — it rewrites the
**same** `docs/site/server/0.8/` folder. Here, with an igni-server checkout beside
this repository (or at `IGNI_SERVER_DIR`), run `node scripts/sync-docs.mjs server`:
it copies the updated content into `content/server/0.8/` in place. The `versions`
list is unchanged (`['0.8']`), so there is nothing to touch in `docsManifest.ts`
and no new sitemap or bucket-object entries — the address stayed the same.

**Sync from the release, never from main.** Between releases igni-server's
`main` keeps writing unreleased text into the current minor's folder, so the
checkout you sync from is the release tag, or a branch made from it that only
corrects the shipped text. The `0.12` folder came from igni-server's
`docs/0.12-snapshot-fixes` (made from `v0.12.3`), the `0.13` folder from
`docs/0.13-snapshot-fixes` (made from `v0.13.0`), the `0.14` folder from the
`v0.14.2` tag itself (each patch re-synced it in place), and the `0.15` folder
from the `release/0.15.0` branch the `v0.15.0` tag is cut from. The same holds
for Fleet.

**A new minor (e.g. 0.9.0).** Same first two steps, but `make docs-site` writes a
new `docs/site/server/0.9/` folder; the sync lands it as `content/server/0.9/`
(the old `0.8/` folder stays as the previous series). Then:

1. **Prepend the version** in `docsManifest.ts`: `versions: ['0.9', '0.8']`, and
   add any new article's title/description/category to `DOCS`.

2. **Regenerate the sitemap and bucket objects** and run the checks, exactly as
   for a hand-written package above.

**Fleet** works the same way, from igni__cloudvm (default branch `master`): bump
`[workspace.package] version` in `Cargo.toml`, edit the articles under
`docs/site-src/`, run `python3 tools/site_docs.py`, then here, with an
igni__cloudvm checkout beside this repository (or at `IGNI_CLOUDVM_DIR`), run
`node scripts/sync-docs.mjs fleet`. Fleet versions on its own cadence, so its
generator stamps the **whole version** (`0.1.2`) rather than a minor series: a
new release writes a new `docs/site/fleet/<version>/` folder and the sync lands
it as `content/fleet/<version>/`, so a new version is prepended to fleet's
`versions` and the sitemap regenerated, exactly as for a new minor above.

### The SDK

The SDK docs are generated next to the code too, one immutable snapshot per
release under `src/docs/sdk/<version>/` (the whole generated tree, `index.json`
included). When igni-sdk releases, say, 0.2.4:

1. In igni-sdk at the release tag (`sdk-v0.2.4`), `make sdk-docs` has written
   `docs/site/` (it is committed there).
2. Here, with that checkout beside this repository (or at `IGNI_SDK_DIR`), run
   `node scripts/sync-docs.mjs sdk`. It reads the version from the checkout's
   `docs/site/index.json` (all six packages must agree) and copies the tree into
   `src/docs/sdk/0.2.4/`. It refuses to write into a past release's folder;
   re-running it for the latest release updates that folder in place.
3. There is no version list to edit: the folders are the list (newest first by
   version number), so `0.2.4` becomes latest. Restart `npm run dev` if it is
   running — vite.config.ts picks the latest folder when it starts.
4. `npm run sitemap` (the canonical SDK paths now come from 0.2.4) and the
   checks, as above; `site-routes.mjs` adds the pinned `docs/sdk/0.2.4/...`
   objects by itself.

`node scripts/sync-docs.mjs sdk --check` (and `src/test/sdkDocsSync.test.ts`,
when a checkout is there) compares the checkout with the **latest** snapshot
and fails when it is another release or differs. The latest release's index is
bundled; a past release's index and pages are fetched when it is opened, so the
bundle does not grow with each release.

The 0.2.0–0.2.3 snapshots were backfilled from igni-sdk's tags `sdk-v0.2.0` …
`sdk-v0.2.3`, each `docs/site/` as committed at that tag.

Core and app remain hand-written for now; Phase 3 moves one package at a time —
`server` was the pilot and `fleet` followed. When another moves next to its
code, its release step becomes the generated flow above and everything
downstream is unchanged.
