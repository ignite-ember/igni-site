The **BI export** puts an organisation's documents in its BI tool: Power BI, Tableau, Looker, Metabase, or anything that reads Postgres. An organisation's admin switches it on, on DocChain's site, and gets a read-only login. The BI tool then reads a view per document type, with a row per document and a column per field.

Nothing is copied. The views read DocChain's own tables, so a BI tool reads what is there now, and a new type, field or relation type is there at once, with nobody designing a data model or running a loader.

## Switching it on

On DocChain's site, **BI export** (organisation admins and super admins):

1. **Switch on.** DocChain makes the views and a login, and shows the password once. Copy it then.
2. Give the connection to whoever sets up the BI tool: host, port, database and user are on the page.
3. **New password** makes another, shown once; the old one stops working. **Switch off** drops the views and the login.

The login can connect to this organisation's database only, and read the views only: not DocChain's own tables, and no other organisation's database.

## What it reads

| View | A row per | Columns |
|---|---|---|
| `bi.documents` | Document | `document_id`, `slug`, `title`, `kind`, `project_id`, `project`, `type_id`, `type`, `state`, `state_since`, `owner_id`, `visibility`, `version` (its newest), `created_at`, `updated_at`, `metadata` (a note's details, as JSON) |
| `bi.<project>__<type>` | Document of the type | `document_id`, `slug`, `title`, `state`, `state_since`, `owner_id`, `updated_at`, then one column per field |
| `bi.<project>__<type>__<field>` | Row of a table field | `document_id`, `i` (its place), one column per column of the field |
| `bi.relations` | Relation of a document's newest version | `document_id`, `type`, `target_document_id`, `target_n`, `weight`, `state` |
| `bi.versions` | Version | `document_id`, `n`, `author_id`, `created_at`, `content_hash` |

A project called *Risk register* with a type `risk` is `bi.risk_register__risk`. Names are lowercased, with `_` for anything else.

**Columns follow field types:** text, choice, reference and person are text (several choices or people, and a list, are a text array); a number is `numeric`; a date is `date`, or a timestamp when it has a time; a boolean is `boolean`; a link is its URL, with `<field>_sha256` and `<field>_expires` beside it.

**Values are each document's newest version's**, named as the type names them now. A renamed field is a renamed column, and older versions written under the old name still show their values in it. A report that names a column by its old name needs the new one.

```sql
-- Open risks by impact, with how long each has been open
SELECT impact, count(*) AS risks, avg(now() - state_since) AS open_for
FROM bi.risk_register__risk
WHERE state = 'open'
GROUP BY impact
ORDER BY impact DESC;

-- Which controls mitigate which risks
SELECT r.title AS risk, c.title AS control
FROM bi.relations rel
JOIN bi.documents r ON r.document_id = rel.document_id
JOIN bi.documents c ON c.document_id = rel.target_document_id
WHERE rel.type = 'mitigates' AND rel.state = 'confirmed';
```

## What to know

- **It is the whole organisation's.** The login reads every document, whoever may open it, as an admin's export does. A tool that must show each person only what they may open reads through [Cypher](/docs/docchain/search-and-cypher) instead.
- **What it costs.** Measured on a laptop's Postgres at its default settings: at 100,000 documents, counts and group-bys take under 100 ms and queries over field values about 0.3 s; at 1,000,000, a count takes 0.7 s, a group-by on state 1.7 s, a query over field values about 3 s, and importing a whole type of 800,000 rows 5 s. A preview of 1,000 rows or one document by id is instant at any size. That suits BI tools that refresh on a schedule; for a live dashboard over a million documents, ask us about a materialized view.
- **A type change waits briefly for a running BI query** on the old views, up to five seconds, and then asks to be tried again.
- **Not included:** document text, comments and drafts, and decisions and approvals.

## For whoever runs DocChain

- DocChain's database role needs `CREATEROLE` to make the logins, as it needs `CREATEDB`.
- `BI_HOST` and `BI_PORT` are the address the site shows; by default, the host and port of `POSTGRES_URL`. Expose the database to the BI tools' network only.
- Switching the export on stops roles DocChain did not name from connecting to DocChain's databases. A monitoring role that relied on Postgres's default needs `CONNECT` granted to it.
