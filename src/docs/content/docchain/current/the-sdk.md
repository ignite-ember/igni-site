**The DocChain clients** call DocChain from your own code, in Python or TypeScript, as a person, an app, or one of an app's end users. Each call is one operation of the service, and the caller sees and changes exactly what igni's access rules let them, as in the igni app.

## Installing

```bash
pip install igni-doc-chain            # the calls
pip install "igni-doc-chain[room]"    # and a document's live room

npm install @ignite-ember/doc-chain
```

A client's version is the DocChain version it was generated from: client `0.3.0` speaks to DocChain `0.3.0` and later. Both clients are generated from the same description of the service (`openapi.json` in the client repository), so they have the same calls; TypeScript names the methods in camelCase (`doc_chain.watches.setWebhook`) and keeps the fields as the service names them (`project_id`).

## Who is calling

DocChain takes the token igni server gives an identity for DocChain's own address. The client asks for one before each call, and once more after a refused one.

| Caller | Constructor | Token from |
|---|---|---|
| An app, as itself | `DocChain.as_app(app, url)` | igni-client's `App.token_for(url)` |
| One of an app's end users (a space) | `DocChain.as_space(space, url)` | igni-client's `Space.token_for(url)` |
| A person | `DocChain.as_person(person, url)` | igni-client's `Person` or `ApiKey` `.token_for(url)` |
| Code running inside igni (an extension, a VM) | `DocChain.inside_igni()` | igni's own token door; the address is the one igni names |
| Anything else | `DocChain.with_token(url, supply)` | `supply()`, sync or async |

`as_app`, `as_space` and `as_person` take igni-client's objects (`pip install igni-client`), or anything with an async `token_for(audience)`.

```python
from igni_client import App
from doc_chain import DocChain

app = App('app-review-bot', server='https://igni.acme.internal', key_file='app-key.pem')
async with DocChain.as_app(app, 'https://docchain.example.com') as doc_chain:
    projects = await doc_chain.find_projects()
```

```typescript
import { App } from "@ignite-ember/igni-client";
import { DocChain } from "@ignite-ember/doc-chain";

const app = new App("app-review-bot", { server: "https://igni.acme.internal", keyFile: "app-key.pem" });
const docChain = DocChain.asApp(app, "https://docchain.example.com");
const projects = await docChain.findProjects();
```

An organisation admin switches DocChain on for the app in igni's portal. An app opens public documents, its own, documents shared with the whole organisation, and a private document once its owner names the app (`app:<app id>`), as they would name a colleague. It never opens a document shared with an email domain, nor anything in another organisation.

### Acting for somebody

An app carrying out one of its people's requests says whom it acts for. DocChain records them beside the app, in the hash, on each version and decision the app writes, so the record shows both: the app that wrote it, and the person it wrote for. It's the app's word: DocChain doesn't look the id up, and it changes nothing the app may do. Only an app may say it; a person or a space acts for itself (422).

```python
for_ada = doc_chain.acting_for('u_ada')  # the same connection; every call says whom it acts for
await for_ada.chain.append(slug, AppendVersion(content='…', base_n=3))
```

```typescript
const forAda = docChain.actingFor("u_ada"); // the same connection; every call says whom it acts for
await forAda.chain.append(slug, { content: "…", base_n: 3 });
```

On the wire it's the `X-DocChain-Acting-For` header. Versions, decisions and `bi.versions` show it as `acting_for`.

## Where the calls are

| Namespace | What it holds |
|---|---|
| `doc_chain.chain` | One document: `start` (publish version 1), `append`, `read` (every version), `version`, `page`, `delete`, `verify` (check the hash chain), `lineage`, `passages`, `staleness`, `stale`, holds, sources, drafts (`read_draft`, `save_draft`, `drop_draft`, `publish_draft`), `set_writers`, `transfer`, a typed document's `fields` and `move` (to another state), `who_has_access`, `access_log` |
| `doc_chain.graph` | Across documents: `cypher`, `cypher_many`, saved queries (`save_query`, `queries`, `run_query`, `run_queries`, `remove_query`), `search` (by meaning), `similar`, `relations`, `path`, `project_relations`, `project_links`, `decide_relation`, `set_relation_types`, carrying rules (`carrying`, `set_carrying`), `may` (who may take a type's action), exports (`start_export`, `read_export`) |
| `doc_chain.watches` | Watches: `create`, `list`, `get`, `update`, `pause`, `resume`, `delete`, `events`, `set_webhook`, `remove_webhook`, `recipients`, `settings`, `set_settings` |
| `doc_chain.bi` | The BI export, an organisation admin's: `status`, `enable`, `disable`, `config`, `set_config` |
| `doc_chain.storage` | An organisation's graph, an igni super admin's: `organisation`, `set`, `remove`, `replicas`, `add_replica`, `remove_replica` ([Scaling the graph](/docs/docchain/scaling-the-graph#setting-it-up-from-code)) |
| `doc_chain` | Everything else: documents and folders, projects, sharing, access requests, comments and the room, types (`create_type`, `read_type`, `change_type`, `list_types`, `type_history`, `delete_type`), groups (`create_group`, `create_org_group`, `add_group_member`, `remove_group_member`, `rename_group`, `list_groups`, `list_org_groups`, `group_history`, `delete_group`), `set_saved_query_savers`, bulk (`bulk_documents`, `bulk_versions`, `bulk_access`, `bulk_delete`, `bulk_moves`, each with `keep_going` and `dry_run`) and `follow_watches` |

Every request is built from its model in `doc_chain.models`; every answer is a model too.

**Pass the thing, not its id.** Wherever a request takes an id, it also takes the thing the service answered: `type_id=risk`, `doc_chain.add_group_member(committee, …)`, `doc_chain.watches.pause(watch)`, `notify=[committee, ana]`, `slug=document`. The client sends the id (or a project's `project_id`), a group as `group:<id>`, a person by their user id, an app as `app:<id>`, and a document by its slug. A string is still sent as it is, and the same holds in TypeScript (`notify: [committee]`).

## A first session

```python
from doc_chain.models import AppendVersion, PostComment

found = await doc_chain.graph.search(q='rollback plan', project_id=project)
slug = found.hits[0].slug
await doc_chain.post_comment(slug, PostComment(version=1, body='Is step 3 still right?'))
await doc_chain.chain.append(slug, AppendVersion(content='...', base_n=1, sources={'pins': []}))
assert (await doc_chain.chain.verify(slug)).ok
```

```typescript
import { DocChain } from "@ignite-ember/doc-chain";

const docChain = DocChain.withToken("https://docchain.example.com", () => myToken());
const found = await docChain.graph.search({ q: "rollback plan", project_id: project });
```

## Types, groups and access rules

```python
from doc_chain.models import (
    AccessRuleInput, AddMember, ConditionInput, FieldDefinitionInput, FieldType, GroupName, StateDefinition, TransitionDefinition, TypeDefinitionInput,
)

committee = await doc_chain.create_group(register, GroupName(name='risk_committee', label='Risk committee'))
await doc_chain.add_group_member(committee, AddMember(member='ana@acme.example'))
await doc_chain.add_group_member(committee, AddMember(member='app:intake-bot'))

risk = await doc_chain.create_type(register, TypeDefinitionInput(
    name='risk',
    fields=[
        FieldDefinitionInput(name='impact', type=FieldType.NUMBER, filterable=True),
        FieldDefinitionInput(name='review', type=FieldType.DATE),
        FieldDefinitionInput(name='owner', type=FieldType.PERSON, grants='write'),
    ],
    states=[StateDefinition(name='open', initial=True), StateDefinition(name='closed', final=True)],
    transitions=[TransitionDefinition(from_state='open', to_state='closed', by=[committee])],
    access=[
        AccessRuleInput(who='role:admin', grants='write'),
        AccessRuleInput(
            who=committee, grants='read', when=ConditionInput(field='impact', op='gte', value=4)
        ),
    ],
))
```

```typescript
import { FieldType } from "@ignite-ember/doc-chain";

const committee = await docChain.createGroup(register, { name: "risk_committee", label: "Risk committee" });
await docChain.addGroupMember(committee, { member: "ana@acme.example" });
await docChain.addGroupMember(committee, { member: "app:intake-bot" });

const risk = await docChain.createType(register, {
  name: "risk",
  fields: [
    { name: "impact", type: FieldType.NUMBER, filterable: true },
    { name: "review", type: FieldType.DATE },
    { name: "owner", type: FieldType.PERSON, grants: "write" },
  ],
  states: [{ name: "open", initial: true }, { name: "closed", final: true }],
  transitions: [{ from_state: "open", to_state: "closed", by: [committee] }],
  access: [
    { who: "role:admin", grants: "write" },
    { who: committee, grants: "read", when: { field: "impact", op: "gte", value: 4 } },
  ],
});
```

[Document types](/docs/docchain/document-types), [Access](/docs/docchain/access) and [Groups](/docs/docchain/groups) say what each part means.

## Cypher

`doc_chain.graph.cypher` runs your own read-only Cypher, with your own parameters, over only the documents the caller may open: the service rewrites the query to that before it runs. Name a project to read one, or leave it out to read every project the caller may see.

```python
from doc_chain.models import GraphCypherQuery

answer = await doc_chain.graph.cypher(GraphCypherQuery(
    cypher=(
        'MATCH (d:Document)-[:HAS_VERSION]->(v:Version {head: true}) '
        'WHERE d.kind = $kind AND v.created_at >= $since '
        'RETURN d.doc_id AS id, d.name AS name, v.n AS version'
    ),
    parameters={'kind': 'policy', 'since': '2026-01-01'},
    max_rows=5000,
))
for row in answer.rows:
    print(row['id'], row['name'], row['version'])
```

```typescript
const answer = await docChain.graph.cypher({
  cypher:
    "MATCH (d:Document)-[:HAS_VERSION]->(v:Version {head: true}) " +
    "WHERE d.kind = $kind AND v.created_at >= $since " +
    "RETURN d.doc_id AS id, d.name AS name, v.n AS version",
  parameters: { kind: "policy", since: "2026-01-01" },
  max_rows: 5000,
});
for (const row of answer.rows ?? []) {
  console.log(row.id, row.name, row.version);
}
```

Up to 10,000 rows with whole values, 30 seconds at most. [Search and Cypher](/docs/docchain/search-and-cypher) has the graph, the limits, `cypher_many` for a dashboard's queries, and what is refused.

## Watches

```python
from doc_chain.models import ConditionInput, NewWatch

watch = await doc_chain.watches.create(NewWatch(
    name='High risks opened',
    type_id=risk,
    condition=ConditionInput(all=[ConditionInput(field='impact', op='gte', value=4), ConditionInput(state=['open'])]),
    notify=[committee, 'field:owner'],
))

async for batch in doc_chain.follow_watches(after=saved_cursor):
    for event in batch.events:
        versions = await doc_chain.chain.read(event.slug)
    saved_cursor = batch.next
```

```typescript
const watch = await docChain.watches.create({
  name: "High risks opened",
  type_id: risk,
  condition: { all: [{ field: "impact", op: "gte", value: 4 }, { state: ["open"] }] },
  notify: [committee, "field:owner"],
});

for await (const batch of docChain.followWatches(savedCursor)) {
  for (const event of batch.events ?? []) {
    const versions = await docChain.chain.read(event.slug);
  }
  savedCursor = batch.next;
}
```

[Watches](/docs/docchain/watches), [Webhooks](/docs/docchain/webhooks) and [Moments in time](/docs/docchain/moments-in-time) cover the rest.

## Consistency

A write is **strong** unless asked otherwise: it is in DocChain's graph, and so decides every read, before its answer comes back. A load can be **eventual**: the data is committed at once and the graph follows a moment later.

```python
bulk = doc_chain.with_consistency('eventual')             # the same client, its writes eventual
for page in pages:
    await bulk.chain.start(page)
found = await doc_chain.project_documents(project)        # waits until the load is in the graph
```

```typescript
const bulk = docChain.withConsistency("eventual");        // the same client, its writes eventual
for (const page of pages) {
  await bulk.chain.start(page);
}
const found = await docChain.projectDocuments(project);   // waits until the load is in the graph
```

An eventual write's answer names its change (`doc_chain.last_change`); the client's reads wait for the newest one it was given, so it reads its own writes. `DocChain(..., consistency='eventual')` makes every write eventual; `reads_wait=False` lets reads go without waiting. [Bulk and consistency](/docs/docchain/bulk-and-consistency) has more.

## When the service says no

Each refusal is a `DocChainError` with the service's `status` and `detail`:

| Error | Status | Meaning |
|---|---|---|
| `NotSignedIn` | 401 | The token was refused even after a fresh one |
| `NotAllowed` | 403, 404 | No such document, or not one the caller may open. The service doesn't say which |
| `Conflict` | 409 | Somebody wrote first; read again and retry |
| `Invalid` | 400, 422 | The call itself is wrong; `detail` says why |
| `Busy` | 429 | The graph is busy with queries over everything; wait `retry_after` seconds. The client has already waited and retried a few times |
| `ServiceUnavailable` | 5xx | The service, or something it needs, can't answer now |

Any other status, such as `410` for a watch cursor older than the replay window, is a plain `DocChainError`.

```python
from doc_chain import Conflict, NotAllowed

try:
    await doc_chain.chain.append(slug, AppendVersion(content=text, base_n=n))
except Conflict:
    ...   # somebody appended first: read the head again and redo the change
except NotAllowed:
    ...   # gone, or not yours to change
```

```typescript
import { Conflict, NotAllowed } from "@ignite-ember/doc-chain";

try {
  await docChain.chain.append(slug, { content: text, base_n: n });
} catch (error) {
  if (error instanceof Conflict) {
    // somebody appended first: read the head again and redo the change
  } else if (error instanceof NotAllowed) {
    // gone, or not yours to change
  } else {
    throw error;
  }
}
```

## The comment stream and the room

```python
async for cursor in doc_chain.comment_events(since=last):
    changes = await doc_chain.sync_comments(since=cursor)

room = await doc_chain.room(slug)               # needs the [room] extra
async for frame in room.frames():        # hello, roster, draft, edit, cursor, snapshot
    ...
```

```typescript
for await (const cursor of docChain.commentEvents(last)) {
  const changes = await docChain.syncComments({ since: cursor });
}
// The document room (live editing) is in the Python client only.
```

## Licence

The clients are Apache-2.0. The service they call is licensed with DocChain.
