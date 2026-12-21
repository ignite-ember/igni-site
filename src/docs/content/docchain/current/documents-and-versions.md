A document is a stable identity. Each write appends an immutable version, the chain stays linear and append-only, and the head moves to the newest version. Everything the agent and your code write sits in the service from the moment it is created.

## Writing, drafts and publishing

Every document has at most one **draft**. A draft is readable by anyone who may read the document and writable by anyone who may append (the owner plus the document's writers). Drafting does not write a version; it writes **the draft** — a separate piece of state.

Publishing the draft is a separate, deliberate act. That is why writing the draft and publishing it are two separate calls — `PUT /v1/docchain/shared/{slug}/draft` and `POST /v1/docchain/shared/{slug}/draft/publish` — the second is a decision about what everybody reads.

Editing does not create new versions silently. The archivist and the SDK each make an explicit choice to publish:

- **The agent** (`docchain_edit_draft` and `docchain_publish_draft`): write the draft first, then ask permission to publish it.
- **The SDK**: `doc_chain.chain.save_draft` writes the draft and `doc_chain.chain.publish_draft` publishes it; `doc_chain.chain.start` publishes a new document's first version and `doc_chain.chain.append` its next one directly.
- **A person** in igni app's DocChain page: edit the draft, then publish when ready.

## Versions as a hash chain

When a draft becomes a version, the server is the **ordering authority** and nothing more. It assigns `n`; the chain stays linear and append-only. An append must state the version it was written from, and `base_n` has no default — a default would mean a client that lost track silently appending over whoever got there first.

If the base has moved, the answer is 409 carrying the versions you are missing, so a rebase takes one round trip rather than three:

```json
{
  "head_n": 9,
  "missing": [
    {"n": 8, "base_n": 7, "content": "…", "content_hash": "…"},
    {"n": 9, "base_n": 8, "content": "…", "content_hash": "…"}
  ]
}
```

Nothing is merged on your behalf. Version content is capped at 512 KB; the rendered page at 4 MB.

Each version is immutable once written. A version records:

- `n`: the version number.
- `base_n`: the version it was written from.
- `content`: the markdown or other source.
- `content_hash`: the SHA256 hash of content, part of the chain so an auditor can verify every version matches its hash.
- `created_at`: when it was written.
- `session_id`: the igni session that wrote it (if from an agent).
- `acting_for`: whom the app writing it said it acts for, in the hash ([The SDK](/docs/docchain/the-sdk), "Acting for somebody").

The hash chain grows from version to version. `verify()` on the chain checks every link.

## Sharing a document

A document starts `private`. Sharing it means choosing who may open it. When you share a document from the igni app's DocChain page, the app calls the service:

```json
{
  "project_id": "…",
  "doc_id": "…",
  "title": "Auth design",
  "kind": "note",
  "version": 7,
  "html": "<!doctype html>…",
  "visibility": "users",
  "audience": ["sam@acme.test"]
}
```

The service URL is the documents service's own, on a hostname of its own such as `https://docchain.example.com` — never a path on igni server. The schema sets `extra='forbid'`, so a client that sends an unknown field gets a 422 instead of having it quietly stored.

**The page is a projection, not a dump.** The extension renders the chosen version — the same code path as a local HTML, Markdown or PDF export, so a shared page never holds more than a file you exported yourself. Sharing several documents together keeps the confirmed links between them; a link to a document that was not shared is dropped, not rendered, because a dangling reference leaks the name of private work.

**Re-sharing keeps the link.** The row is upserted per owner and document, so the document keeps the same slug and URL.

The response is the URL, the slug and the version:

```json
{
  "url": "https://igni.acme.example/?open=igni.docchain&slug=9f4c1ad73e2b8056c1d4ef",
  "slug": "9f4c1ad73e2b8056c1d4ef",
  "version": 7
}
```

A **public** document's link is the service's own reader, `https://docchain.example.com/d/<slug>`, which needs no igni account. Every other link opens the document in the igni app, at the address set as the service's `APP_BASE_URL`; without it, the link falls back to the reader. The slug is 22 random hex characters (about 88 bits), never derived from the title — a guessable slug would be an access-control decision made by whoever picked the title.

## Visibility and who may read

Visibility is one of five values, fixed server-side:

| Visibility | Who may open it | Needs a session |
|---|---|---|
| `private` (default) | the owner, plus anyone named in `audience` | yes |
| `users` | the owner and the named `audience` — a non-empty audience is required, else 400 | yes |
| `domain` | anyone whose account email shares the author's domain | yes |
| `organisation` | everyone in the organisation, people and apps (not an app's end users) | yes |
| `public` | anyone with the link | no |

Three things about this are easy to get wrong:

- **The audience is consulted under every visibility**, not just `users`. Adding a name to a domain-visible document does let that person in. Entries match on account email *or* user id, case-folded.
- **The domain is the server's, not the client's.** It is derived from the account at publish time and stored on the row. A client cannot name its own domain (it could otherwise publish into someone else's), and an author who later changes employer does not silently re-target a document at the new one. Publishing `domain` from an account with no readable address is a 400.
- **An unrecognised visibility denies.** A value this server does not understand never widens access.

`domain` is trustworthy exactly as far as the address on an account is. If your deployment sets `oidc_link_by_email`, it has decided its IdP is authoritative for identity, and `domain` inherits that decision.

Anonymous readers of a public document get the head version only, with author addresses withheld. The chain is how the document got there; that is for the people working on it.

## The public reader

`GET /v1/docchain/shared/{slug}` returns the stored page as `text/html`, with `nosniff`, `Cache-Control: no-store` on every response, and a Content-Security-Policy of `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`. The page is self-contained by construction; the header means one that somehow is not fails closed in the browser instead of quietly fetching.

If a reader may not open a document, they get **404 — the same answer as a slug that was never issued**. That is the rule across the whole surface: nothing confirms that a private document exists to somebody who cannot open it.

One narrow exception exists for the case of holding a link that does not work. `GET /v1/docchain/shared/{slug}/access` requires a session and, for a slug that is real, returns the title and the owner's name and address — enough to know what you were pointed at and whom to ask. A slug that does not exist still 404s. `POST` to the same path raises an access request; the owner reads the queue at `GET /v1/docchain/shared/{slug}/access-requests` and settles one at `POST /v1/docchain/shared/{slug}/access-requests/{request_id}`. Granting adds the identity to the audience before the request is marked settled.

## Writing and comments

Reading and writing are authorised separately. Write is **always an explicit grant**: a `writers` list, set by the owner at `PUT /v1/docchain/shared/{slug}/writers`, replacing the list wholesale so revoking is the same call as granting.

Anyone who may open a document may comment on it. A comment is anchored to a specific version and carries the quoted text, because character offsets into a document that has since moved point at the wrong words. Comment bodies are capped at 20,000 characters. Statuses are `open`, `accepted`, `rejected` and `resolved`; accepting records which version applied it in `resolved_in_n`, and a rejected comment is kept rather than deleted — it is the record of a decision.

Only a writer may attach `suggested_text` (replacement wording); a reader who sends it gets a 403 rather than having it silently dropped.

## Versioning visualization

A document's versions form a linear chain:

```igni-diagram
versioning
```

Each version is immutable. When a new version is appended, it records which version it was based on. The head pointer moves to the newest version. No merging happens; if two people try to append from different bases, the second gets the missing versions back and must rebase.

A person can switch to any earlier version to review it, but cannot edit and publish an old version as-is — they must rebase onto the current head first.

## Exporting and sharing versions

A person may export any version they can read as a self-contained HTML file, Markdown, or PDF (PDF is print-to-PDF of the HTML). These exports are projections of the same code path as sharing: the same privacy boundary, the same rendering.

An export of version 3 is a snapshot of that version's content, metadata and relations to other shared documents (confirmed relations that point to documents the owner also shared). It carries no access control, session ids, chunks, embeddings or candidate lineage edges.
