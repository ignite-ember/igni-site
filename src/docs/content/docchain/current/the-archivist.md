The **archivist** is the agent the DocChain extension adds to igni. It alone holds DocChain's tools: when the main agent has something to look up in the project's documents or to write down, it hands the work to the archivist. Reading and writing sit with one agent because a write declares what it was built on, and the archivist cites what the archivist read.

## Its tools

Twenty tools, by what they do:

| Reads | Writes |
|---|---|
| `docchain_search`: find passages by meaning | `docchain_create`: a new document, with the sources it was built on |
| `docchain_read`: a document, or one version | `docchain_revise`: the next version of a document |
| `docchain_list`, `docchain_versions` | `docchain_edit_draft`: write the document's draft |
| `docchain_lineage`: what a document was built on, confirmed and not | `docchain_publish_draft`: publish the draft as the next version |
| `docchain_ask`: a question in plain English, answered with a query written for it | `docchain_move`: move a typed document to another state |
| `docchain_cypher`: a read-only query it wrote itself | `docchain_confirm_source`, `docchain_dismiss_source`: judge a captured source |
| `docchain_pending_sources`: what it read that a write could cite | `docchain_reconcile`, `docchain_repin`: bring a stale document up to date, or say the change does not affect it |
| `docchain_stale`, `docchain_status` | `docchain_delete`: after showing what would go, and only once the person confirms; it marks the document deleted, so it can be undeleted |

## How it behaves

- **A write cites its sources.** `docchain_create` and `docchain_revise` require `sources`: the archivist first asks `docchain_pending_sources` what it read, and declares what the new text rests on. Those become the document's lineage.
- **Drafting and publishing are two acts.** It answers a comment, or works on a change, in the draft. It publishes only when the person asks: the second act is a decision about what everybody reads.
- **A stale document is reconciled, not rewritten.** For a document whose source moved on, `docchain_reconcile` shows it what changed between the pinned version and the source's head. If the change matters, it reconciles with new text; if not, `docchain_repin` moves the pin forward. Neither happens unless it has looked.
- **Revise rather than re-create.** A new version keeps the document's history, links and readers.

## Its Cypher

`docchain_cypher` and `docchain_ask` run in the service, not on the person's machine, through the same rewrite as the SDK's Cypher: every node a query can touch is a document the person may open, in the folder's project, and writes, procedure calls and several statements are refused. The limits are made for a model's context: at most 200 rows, each cell cut to 600 characters, and 10 seconds. Code that needs more uses the [SDK's Cypher](/docs/docchain/search-and-cypher), with up to 10,000 whole rows.

## In igni's prompt

The extension replaces four sections of igni's main prompt (what the main agent is told about project knowledge, durable knowledge, reading, and the project's documents) so the main agent knows to hand that work to the archivist.

## Switching it off

DocChain reaches a group only when an organisation admin switches its extension on for that group. Switched off, the archivist and its tools are gone, and igni's own prompt tells the agent there is nowhere to file project knowledge this session: it says so plainly rather than promising to record something, and it does not file a codebase convention into the person's own memory instead. See [Administering your organisation](/docs/server/administering-your-organisation).
