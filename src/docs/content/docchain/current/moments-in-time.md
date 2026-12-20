A watch can tell of a **moment in time** instead of a document starting or stopping to meet a condition: thirty days before a contract expires, or a week after a risk was opened and is still open.

## A moment

```python
from igni_artifacts_client.models import ConditionInput, DueMoment, NewWatch

await dc.watches.create(NewWatch(
    name='Reviews due in 30 days',
    type_id=risk.id,
    condition=ConditionInput(state=['open']),
    due=DueMoment(of='field:review', days=-30),
    notify=['field:owner'],
))
```

`due` names when:

| `of` | The moment is |
|---|---|
| `field:<name>` | `days` after the document's date field `<name>`, or before it when `days` is negative. The field must be a `date` field of the watch's type, so a watch with a field moment names its `type_id` |
| `state` | `days` after the document entered the state it is in now |

`days` is from -3,650 to 3,650. `0` is the moment itself.

```python
DueMoment(of='field:expires', days=-30)   # thirty days before it expires
DueMoment(of='field:expires', days=0)     # the day it expires
DueMoment(of='state', days=7)             # a week in its state
```

The event is `due`, said once, when the moment comes **and** the document meets the watch's condition then. A watch with no condition tells of every document in its scope. A risk closed before its review date gives no `due` event, because it no longer meets `state is open`.

```python
async for batch in dc.follow_watches(after=cursor):
    for event in batch.events:
        if event.event == 'due':
            await remind(event.slug)
```

## When it fires

- **On time, give or take half a minute.** DocChain keeps each document's next moment and looks for the ones that have come every 30 seconds. It does not wait for a daily run.
- **A moved date moves the moment.** Changing the date, or moving the document to another state, sets its moment again.
- **Not for the past.** A moment already past when the watch is made, or when the date is written, is not announced, as a document that already meets a watch when it is made is recorded, not announced.
- **Only while it still meets the condition.** When a moment comes, DocChain asks once more whether the document meets the watch; one that no longer does gives no event.

## What it costs

Nothing scans every document. Each write keeps the next moment of the documents a `due` watch looks at, and only those that meet it, so the store holds at most one moment per document per watch, and none once it has passed.

`due` events are watch events like any other: read with a pull or the stream, sent to a [webhook](/docs/docchain/webhooks), and kept for the organisation's [replay window](/docs/docchain/watches#the-organisations-window).
