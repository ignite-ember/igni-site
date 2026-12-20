DocChain has its own web pages, on the service's hostname (`https://docchain.example.com`), with igni's portal look. People sign in through igni. Documents themselves are read and written in the igni app; the site is for what a project defines, for the organisation's admins to see the whole picture, and for the people who run the server.

## For everybody

| Page | Shows |
|---|---|
| Overview | Whether DocChain is on for the organisation |
| Projects | Each project and what its documents may carry: its document types (fields, states, transitions, access rules), its groups and their members, its details fields and relation types. The project's creator and the organisation's admins change them here; everybody else reads them |
| A public document's link (`/d/<slug>`) | The document, for anybody with the link, signed in or not. It is drawn exactly as the igni app draws it |

## For the organisation's admins

An organisation's admins, and the server's super admins, also see the whole picture of the organisation they are signed in to: every document, every way in, and every watch, whoever owns them. In the igni app nothing changes: a person, admin or not, sees there the documents they may open.

| Page | Shows |
|---|---|
| Documents | Every document of the organisation, whoever may open it, found by title or id and narrowed to a project or a type. Each row says how it is shared, its type and state, its project, its owner and its version |
| A document | Its details and field values, its named readers and writers, who has access and every reason they have it (a name, a group, a role, a field, a rule, a relation), the changes to its access, the watches it meets, its newest text and every version |
| Access | Every way into the organisation's documents: each type's rules as sentences ("Group committee reads the documents where impact is at least 4"), the person fields that grant access, every group with its members, the relation types that carry access, and how many documents are shared each way |
| Watches | Every watch, people's and apps' alike: what it looks at, its condition, when it tells and whom, whether its webhook is sending or failing, how many documents meet it and how many events are kept. The organisation's [replay window](/docs/docchain/watches#the-organisations-window) is set here, inline |
| A watch | The same, its webhook in full (where it sends, what it last took, its last error), and its newest events, each linking to its document |
| BI export | Switching the [BI export](/docs/docchain/bi-export) on and off, where a BI tool connects, a new password, the tables it reads and how current they are |

These pages read; they change nothing but the replay window and the BI export. Documents are changed in the igni app, what projects define on the Projects page, and a watch by its owner, in code.

**Every opening is recorded.** A document an admin opens here is opened without asking whether they may: that is the point of the page. So the service logs each one with who opened which document, for the organisation's own audit.

## For the server's super admins

Under **Server**, which applies to every organisation:

| Page | Shows |
|---|---|
| Organisations | Every organisation of the server in numbers: whether DocChain is on, its documents, its watches and its failing webhooks. The organisation you are signed in to links to its documents; another one, to signing in to it |
| Document storage | Where each organisation's graph is kept, and its replicas. Setting it turns DocChain on for that organisation |

igni signs a person in to one organisation at a time, so a super admin sees one organisation's documents at a time, by signing in to it.

## The same through the SDK

Everything the site shows is data the SDK reads too, as its caller may: [who has access and why](/docs/docchain/access#who-has-access-and-why) for one document, the [types and their rules](/docs/docchain/document-types), [groups](/docs/docchain/groups), and the caller's own [watches](/docs/docchain/watches).
