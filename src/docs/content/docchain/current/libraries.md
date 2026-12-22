A **library** is one organisation's documents released to others: a standards body's controls, a vendor's policy templates, a franchise's procedures, a GRC vendor's framework content for every customer. Each organisation that takes it holds a read-only copy of every release, and relates its own documents to the copies, pinned to exact versions, like any document.

Nothing is read across organisations when anybody queries. The only crossing is the copy, made by DocChain, of exactly what was released, to an organisation it was offered to, after that organisation's admin accepted it.

## Publishing one

An organisation admin makes a project a library, offers it, and releases it:

```python
from doc_chain.models import NewLibrary, NewRelease

library = await doc_chain.publish_library(controls_project, NewLibrary(name='Acme control library'))
await doc_chain.offer_library(library, customer_org_id)          # and to each other organisation
release = await doc_chain.release_library(library, NewRelease(notes='2027.1: ISO 27001:2022 mappings'))
print(release.n, release.documents)
```

```typescript
const library = await docChain.publishLibrary(controlsProject, { name: "Acme control library" });
await docChain.offerLibrary(library, customerOrgId);          // and to each other organisation
const release = await docChain.releaseLibrary(library, { notes: "2027.1: ISO 27001:2022 mappings" });
console.log(release.n, release.documents);
```

- **A release is every document of the project at its current version,** with the project's types and relation types. Releases are numbered and never change. Nothing unreleased ever leaves the organisation.
- **Types are released without their access rules, the people and groups who may move documents, and fields' writers:** those name the publisher's own people.
- **Chosen versions.** `NewRelease(document_versions={slug: n, …})` releases exactly those documents at those versions, say the ones approved, instead of every document at its newest. A document it leaves out is left out of that release.
- **Only to named organisations.** `NewLibrary(allowed_organisations=[…])` keeps the library to those organisations: it can't be offered to another, and another doesn't see it offered. Empty means any organisation it is offered to.
- **Stop offering it** with `doc_chain.withdraw_library(library, org_id)`: that organisation gets no further releases, and keeps what it has.

## Taking one

An admin of an organisation it was offered to accepts it:

```python
offered = (await doc_chain.libraries()).offered
taken = await doc_chain.accept_library(offered[0])
print(taken.copy_project_id)        # a read-only project of your organisation, holding the copies
```

```typescript
const offered = (await docChain.libraries()).offered ?? [];
const taken = await docChain.acceptLibrary(offered[0]);
console.log(taken.copy_project_id);   // a read-only project of your organisation, holding the copies
```

- **A project of your own,** named after the library, readable by everyone in your organisation, written by nobody in it. Its types change only with the library's releases.
- **Every release is copied in as soon as it is published:** a document per released document, each version's text and typed values, its relations among the library's documents. Values are copied exactly as published, including computed fields and fields or choices the publisher has since retired, so a copy always matches the version it came from. Each copy is checked against the published version's hash as it is written; a copy that does not match is not kept, and the reason is shown on the library.
- **Large releases go in chunks** of 250 documents, each written as one change: a chunk that fails leaves nothing behind, in PostgreSQL or the graph, and the copy carries on from the last chunk it finished when it is tried again. On a 4-core cloud machine, a release of 10,019 documents was copied in about 13 minutes. Every copy existed within three minutes; the rest was indexing the new versions for search on the same machine's CPU.
- **Only into organisations where DocChain is on.** A library can't be offered to an organisation id that has no DocChain on this server, and nothing is copied into one where it has been switched off.
- **A later release** arrives as new versions of the copies, and new documents as new copies. A document left out of a release stays, marked `withdrawn`, so what you related to it stays too.
- **Pins follow the copies.** A released document pinned to a version of another released document points, in your copy, to the copy of exactly that version, even when a later release still pins the older one. A pin to a version that was never released points to the target copy's newest version.
- **A release's new documents appear whole.** Documents new in a release stay hidden from your people until the whole release is copied, and then appear in one step; a copy that stops midway shows none of them until it finishes. Documents you already read move to the new release version by version as their chunks are copied, so while a large release is copying some may show the old release and some the new.
- **Relate your own documents to the copies** as to any document: `RelationDeclaration(type='implements', target=copy)`, pinned to the copy's version.

## Seeing where things stand

`doc_chain.libraries()` answers an organisation admin with both sides:

| | |
|---|---|
| `published` | The libraries your organisation publishes: whom each is offered to, its releases, and which release each subscriber holds (and why a copy failed, if it did) |
| `offered` | The libraries offered to your organisation: whether you took each, the project holding it, and the release you hold |

Copies that failed are tried again every 30 seconds until they succeed.
