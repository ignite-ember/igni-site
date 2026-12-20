A **watch** names a condition over documents and who is told. When a document starts meeting the condition, or stops if asked, DocChain writes an event. That is all it does. What follows is the client's job: open a ticket, ask for an approval, or write a proof back as a document.

## A watch

A watch is defined with:

```python
from igni_artifacts_client.models import NewWatch, ConditionInput

watch = await dc.watches.create(NewWatch(
    name='High risks opened',
    project_id=register,
    type_id=risk_type,
    condition=ConditionInput(
        all=[
            ConditionInput(field='impact', op='gte', value=4),
            ConditionInput(state=['open']),
        ]
    ),
    fires='entering',
    notify=['group:<committee>', 'field:owner'],
))
```

A watch has:

- `id`, `name`: identifier and display name.
- `owner`: the person or app that made it. Only they read, change, pause or remove it; to anyone else it does not exist.
- `project_id`, `type_id`, `document_ids` (optional): its scope. With none of them, its scope is everything its owner may read.
- `condition`: the access-rule condition language: `field` comparisons, `state`, `within`, combined with `all` / `any` / `not`. With no condition, every document in scope meets it.
- `fires`: `entering` (default: when a document starts meeting the condition), `leaving`, or `both`.
- `due` (optional): a moment to tell of instead of a document change (see [Moments in time](/docs/docchain/moments-in-time)).
- `notify`: who is told, named with the subjects an access rule uses (below), at most 50. Empty means the owner.
- `state`: `active` or `paused`.
- `version`: for optimistic locking; a change carries `if_version`.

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

Events are written in an outbox in Postgres. `GET /docchain/watches/events?after=<cursor>&limit=100` returns the events after the cursor that are for the reader, oldest first, plus `next`: the cursor to pull from next.

**Order.** The cursor is the event's `seq`. Events are written under a per-organisation transaction lock, so they commit in `seq` order. A reader whose cursor has passed an event can never later be handed an older one that committed late.

**A cursor older than the replay window** gets `410 Gone`, with guidance to read the documents afresh and pull from now. The replay window default is 7 days, configurable per organisation.

**The stream.** `GET /docchain/watches/stream` is server-sent events, saying only "pull now". The cursor lives with the client, so a dropped connection decides how soon an event is read, never whether it is.

## The SDK

Python and TypeScript clients have the same calls:

```python
# Create and manage
watch = await dc.watches.create(NewWatch(...))
watch = await dc.watches.update(watch.id, WatchChange(if_version=watch.version, notify=[...]))
await dc.watches.pause(watch.id)
await dc.watches.resume(watch.id)   # what meets it now is recorded, not announced
await dc.watches.delete(watch.id)

# Follow events
async for batch in dc.follow_watches(after=saved_cursor):
    for event in batch.events:
        versions = await dc.chain.read(event.slug)   # read as you may
    saved_cursor = batch.next

# Pull on your own schedule
batch = await dc.watches.events(after=cursor)
```

A watch's condition is changed without crossing someone else's edit using `if_version` (409 if it conflicts).

Pausing a watch stops telling of new changes. Resuming records what meets it then, not a backlog.

## Webhooks

A backend that would rather be called gives the watch a webhook:

```python
hook = await dc.watches.set_webhook(watch.id, WebhookSet(url='https://backend.acme.example/docchain'))
# hook.secret is shown once; store it
```

Events are posted as JSON to the URL with an `X-DocChain-Signature` header (see [Webhooks](/docs/docchain/webhooks) for format and verification).

The watch fires when documents enter or leave the condition, as usual. Each event batch is delivered at most once per batch (via `Idempotency-Key`), with retries and backoff if delivery fails. Recipients are resolved at delivery and checked against access.

## Reaching limits

A watch that lists `access:read` or `access:write` as notify subjects may reach many people. The service caps the recipient list at 1,000 identities. A webhook delivery checks access before delivering, so the posted event batch names only those who may see it.
