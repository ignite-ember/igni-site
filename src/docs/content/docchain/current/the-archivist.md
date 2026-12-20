The **archivist** is an agent that ships with the DocChain extension. It has exclusive access to 19 tools that let it write, read, search and manage documents. It is told to publish a draft only when someone asked it to: writing the draft and publishing it are two acts on purpose.

## The archivist's tools

| Tool | Does |
|---|---|
| `docchain_search` | Search for documents by meaning: `q='rollback plan'`. Returns the top 10 hits. |
| `docchain_read` | Read a document or a specific version: `slug, version=5`. Returns the content, metadata, and lineage. |
| `docchain_create` | Create a new document: `title, kind, content`. Returns the document id. |
| `docchain_edit_draft` | Edit the draft of a document: `slug, content, metadata, relations, citations`. Replaces the draft. |
| `docchain_publish_draft` | Publish the draft as a version: `slug, base_n`. Returns version number. |
| `docchain_revise` | Reconcile a stale document: `slug, sources={...}`. Suggests the diff to bring it up to date. |
| `docchain_lineage` | Get the lineage of a document: `slug`. Returns sources and dependents, with staleness. |
| `docchain_cypher` | Query the graph: `cypher='MATCH (d:Document) RETURN d.name'`. Returns rows. Time limit 10s, 200 rows. |
| `docchain_comment` | Comment on a document: `slug, version, text, quoted`. Returns comment id. |
| `docchain_comment_reply` | Reply to a comment: `comment_id, text`. |
| `docchain_approve` | Approve a version: `slug, reason, basis={...}`. |
| `docchain_reject` | Reject: `comment_id, reason`. Marks a comment as rejected. |
| `docchain_transition` | Move a document between states: `slug, to, reason`. |
| `docchain_halt` | Halt a document: `slug, reason, tag`. Blocks transitions and approvals. |
| `docchain_release` | Release a halted document. |
| `docchain_relate` | Create a relation: `from_slug, to_slug, type, pinned_versions`. |
| `docchain_access` | Share a document: `slug, visibility, audience, writers`. Returns the shared URL. |
| `docchain_export` | Export to HTML: `slug, version`. Returns the self-contained page. |
| `docchain_ask` | Ask a question using the graph: `q='how many risks are open'`. Builds a Cypher query and runs it. |

## How it works

The extension replaces four sections of igni's main prompt:

1. **Project knowledge:** what documents are in this project.
2. **Durable knowledge:** documents the person or team has written and filed.
3. **Reading:** when you need to understand something, the archivist may search and read documents.
4. **This project's documents:** the archivist has the tools to find and write them.

The main agent sees that work is handed to the archivist. When the main agent needs to understand project context, it calls `docchain_search` and `docchain_read`. When it has a decision to record, it calls `docchain_create` and `docchain_publish_draft`.

## Cypher limits for the model

The archivist's Cypher runs in a read-only session:

- **Time:** at most 10 seconds.
- **Rows:** at most 200 rows returned.
- **Statements:** a single statement only.
- **Procedure calls:** refused (no `CALL`).
- **Writes:** refused (no `CREATE`, `SET`, `DELETE`).

These limits prevent runaway queries and protect the service. If a query exceeds them, it returns `Busy` (HTTP 429) and the tool handles the error.

## Writing and publishing

The archivist has two separate tools for writing: `docchain_edit_draft` and `docchain_publish_draft`. This separation is intentional:

- `docchain_edit_draft`: write or update the draft.
- `docchain_publish_draft`: publish the draft as a version, with an explicit intent and basis.

The archivist is instructed to draft first, then ask the person for permission to publish. This keeps the person in control of what gets recorded as shared work.

## Citing sources

When the archivist writes a new document, it may cite passages from documents it read:

```python
citations=[
    CitedSource(
        doc_id='d-567',
        passages=[
            CitedPassage(passage='The key insight is...', chunk_id='c-123'),
        ],
    ),
]
```

These citations create `confirmed` lineage edges automatically.

## Switching it off

DocChain reaches a group only when an org admin switches its extension on for that group. Switched off, the archivist and its tools are gone, and igni's own prompt tells the agent there is nowhere to file project knowledge this session: it says so plainly rather than promising to record something.

See [Administering your organisation](/docs/server/administering-your-organisation).

## Errors

The archivist's tools follow the same error handling as the SDK:

- **`NotSignedIn`:** token is missing or invalid.
- **`NotAllowed`:** you do not have permission for this.
- **`Conflict`:** the document changed; check missing versions.
- **`Invalid`:** input validation failed.
- **`ServiceUnavailable`:** the service is temporarily down.
- **`Busy`:** a query hit the time or row limit.

The tools answer with an error message the main agent can read and potentially retry or explain to the person.
