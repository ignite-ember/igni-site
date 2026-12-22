A **watch** names a condition over documents and who is told. When a document starts meeting the condition, or stops if asked, DocChain writes an event. That is all it does. What follows is the client's job: open a ticket, ask for an approval, or write a proof back as a document.

## A watch

A watch is defined with:

```python
from doc_chain.models import ConditionInput, NewWatch, WatchFires

watch = await doc_chain.watches.create(NewWatch(
    name='High risks opened',
    project_id=register,
    type_id=risk_type,
    condition=ConditionInput(
        all=[
            ConditionInput(field='impact', op='gte', value=4),
            ConditionInput(state=['open']),
        ]
    ),
    fires=WatchFires.ENTERING,
    notify=['group:<committee>', 'field:owner'],
))
```

```typescript
import { WatchFires } from "@ignite-ember/doc-chain";

const watch = await docChain.watches.create({
  name: "High risks opened",
  project_id: register,
  type_id: riskType,
  condition: {
    all: [
      { field: "impact", op: "gte", value: 4 },
      { state: ["open"] },
    ],
  },
  fires: WatchFires.ENTERING,
  notify: ["group:<committee>", "field:owner"],
});
```

A watch has:

- `id`, `name`: identifier and display name.
- `owner`: the person or app that made it. Only they read, change, pause or remove it through the API. The organisation's admins see every watch, read-only, on DocChain's site (Watches).
- `project_id`, `type_id`, `document_ids` (optional): its scope. With none of them, its scope is everything its owner may read.
- `condition`: the access-rule condition language: `field` comparisons, `state`, `within`, combined with `all` / `any` / `not`. With no condition, every document in scope meets it.
- `fires`: `entering` (default: when a document starts meeting the condition), `leaving`, `both`, or `changed` (each new version of a document that meets it, below).
- `fields` (with `changed`): only a change to one of these fields counts.
- `skip_actor`: leaves out whoever wrote the version an event is of. They know already.
- `due` (optional): up to 50 moments to tell of instead of a document change, each with its own time zone and time of day (see [Moments in time](/docs/docchain/moments-in-time)). One moment given on its own is a list of one.
- `notify`: who is told, named with the subjects an access rule uses (below), at most 50. Empty means the owner.
- `state`: `active` or `paused`.
- `version`: for optimistic locking; a change carries `if_version`.

## Changes

`fires='changed'` tells of each new version of a document that met the watch before it and meets it still: "a risk was updated", "a deployment changed". With `fields`, only a change to one of those fields counts.

```python
from doc_chain.models import WatchFires

await doc_chain.watches.create(NewWatch(
    name='Risk updated',
    type_id=risk_type,
    fires=WatchFires.CHANGED,
    fields=['impact', 'likelihood', 'owner'],
    notify=['field:owner'],
    skip_actor=True,          # whoever made the change is not told of it
))
```

```typescript
import { WatchFires } from "@ignite-ember/doc-chain";

await docChain.watches.create({
  name: "Risk updated",
  type_id: riskType,
  fires: WatchFires.CHANGED,
  fields: ["impact", "likelihood", "owner"],
  notify: ["field:owner"],
  skip_actor: true,          // whoever made the change is not told of it
});
```

- **Once per version.** DocChain remembers the version it last saw each document at; a retry tells of nothing twice.
- **Entering and leaving are not changes.** A document that starts or stops meeting the condition is what an `entering` or `leaving` watch is for.
- **Renames are followed.** Values are compared under the type's current field names.
- A watch tells of changes or of a moment, not both.

## Who is told

`notify` lists subjects exactly as an access rule's `who` does:

| Subject | Means |
|---|---|
| a person's id or address | that person |
| `group:<id>` | the group's members, as they are when the event is read |
| `role:<name>` | everyone with that role in the organisation |
| `field:<name>` | the people a person field of the document names when the event is written (`field:owner`) |
| `access:read` / `access:write` | everyone who may read or write the document. **Only an organisation admin may name these**, since they can reach many people. |

**Resolved when read, not when fired.** An event row records its subjects, with each `field:` subject replaced by the people it named at that moment. A pull returns an event when both of these hold:

- it names the reader: by their id or address, a group they are in now, their role, or `access:*`;
- the reader may read the document now.

So a new group member sees events still in the replay window, and someone who has lost access to a document stops seeing its events.

**One row per event, not per person.** An event is one row whatever its audience, so a group of 5,000 is one row.

## Delivery

Events are written in an outbox in Postgres. `GET /docchain/watches/events?after=<cursor>` (`limit` 200 by default, at most 1,000) returns the events after the cursor that are for the reader, oldest first, plus `next`: the cursor to pull from next.

**Order.** The cursor is the event's `seq`. Events are written under a per-organisation transaction lock, so they commit in `seq` order. A reader whose cursor has passed an event can never later be handed an older one that committed late.

**A cursor older than the replay window** gets `410 Gone`: read the documents afresh and pull from `0`. See [the organisation's window](#the-organisations-window).

**The stream.** `GET /docchain/watches/stream` is server-sent events, saying only "pull now". The cursor lives with the client, so a dropped connection decides how soon an event is read, never whether it is.

## The organisation's window

Events are kept for a replay window: 7 days unless the organisation's admin changes it, from 1 to 90 days. A client can be away that long and catch up from its cursor. Older days are dropped whole, so the store stays bounded however many events the organisation's watches write.

```python
from doc_chain.models import WatchSettingsChange

print((await doc_chain.watches.settings()).retention_days)
await doc_chain.watches.set_settings(WatchSettingsChange(retention_days=30))   # an organisation admin's to set
```

```typescript
console.log((await docChain.watches.settings()).retention_days);
await docChain.watches.setSettings({ retention_days: 30 });   // an organisation admin's to set
```

The admins can also set it on DocChain's site, on the Watches page. A shorter window drops the older days at the next pass; a client whose cursor is older than the window gets `410` and starts again from `0`, reading the documents it cares about afresh.

## The SDK

Python and TypeScript clients have the same calls:

```python
# Create and manage
watch = await doc_chain.watches.create(NewWatch(...))
watch = await doc_chain.watches.update(watch, WatchChange(if_version=watch.version, notify=[...]))
await doc_chain.watches.pause(watch)
await doc_chain.watches.resume(watch)   # what meets it now is recorded, not announced
await doc_chain.watches.delete(watch)

# Follow events
async for batch in doc_chain.follow_watches(after=saved_cursor):
    for event in batch.events:
        versions = await doc_chain.chain.read(event.slug)   # read as you may
    saved_cursor = batch.next

# Pull on your own schedule
batch = await doc_chain.watches.events(after=cursor)
```

```typescript
// Create and manage
let watch = await docChain.watches.create({ name: "High risks opened", type_id: riskType /* … */ });
watch = await docChain.watches.update(watch, { if_version: watch.version, notify: [/* … */] });
await docChain.watches.pause(watch);
await docChain.watches.resume(watch);   // what meets it now is recorded, not announced
await docChain.watches.delete(watch);

// Follow events
for await (const batch of docChain.followWatches(savedCursor)) {
  for (const event of batch.events ?? []) {
    const versions = await docChain.chain.read(event.slug);   // read as you may
  }
  savedCursor = batch.next;
}

// Pull on your own schedule
const batch = await docChain.watches.events({ after: cursor });
```

A watch's condition is changed without crossing someone else's edit using `if_version` (409 if it conflicts).

Pausing a watch stops telling of new changes. Resuming records what meets it then, not a backlog.

## Webhooks

A backend that would rather be called gives the watch a webhook:

```python
hook = await doc_chain.watches.set_webhook(watch, WebhookSet(url='https://backend.acme.example/docchain'))
# hook.secret is shown once; store it
```

```typescript
const hook = await docChain.watches.setWebhook(watch, { url: "https://backend.acme.example/docchain" });
// hook.secret is shown once; store it
```

Events are posted as JSON to the URL with an `X-DocChain-Signature` header (see [Webhooks](/docs/docchain/webhooks) for format and verification).

The watch fires when documents enter or leave the condition, as usual. Delivery is at least once: a batch is retried with backoff until its endpoint takes it, and a retry carries the same `Idempotency-Key`, so the endpoint drops a batch it has already taken. Each event lists the people it tells, resolved when it is sent and each checked against access.

## Reaching limits

A watch that lists `access:read` or `access:write` as notify subjects may reach many people. A webhook event lists at most 1,000 of them, with `recipients_more` set when there are more; the rest are paged with `doc_chain.watches.recipients(watch_id, seq, after=…)`. Every person listed has been checked against access when the batch was sent, so it names only those who may read the document.
