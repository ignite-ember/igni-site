A watch can tell of **moments in time** instead of a document starting or stopping to meet a condition: thirty days before a contract expires, or a week after a risk was opened and is still open.

## A moment

```python
from doc_chain.models import ConditionInput, DueMoment, NewWatch

await doc_chain.watches.create(NewWatch(
    name='Reviews due in 30 days',
    type_id=risk,
    condition=ConditionInput(state=['open']),
    due=[DueMoment(of='field:review', days=-30)],
    notify=['field:owner'],
))
```

```typescript
await docChain.watches.create({
  name: "Reviews due in 30 days",
  type_id: risk,
  condition: { state: ["open"] },
  due: [{ of: "field:review", days: -30 }],
  notify: ["field:owner"],
});
```

`due` lists up to 50 moments, each tracked on its own for each document. A moment names when:

| `of` | The moment is |
|---|---|
| `field:<name>` | `days` after the document's date field `<name>`, or before it when `days` is negative. The field must be a `date` field of the watch's type, so a watch with a field moment names its `type_id` |
| `state` | `days` after the document entered the state it is in now |

`days` is from -3,650 to 3,650. `0` is the moment itself.

Each moment may also say a time of day, `at` (`HH:MM`), and the time zone it is in, `zone` (an IANA name such as `Europe/Amsterdam`; `UTC` by default). The day is worked out in that zone, so 09:00 stays 09:00 across a clock change. Without `at`, a date field's moment is that day's midnight in the zone, and a date and time's moment is its own time.

```python
DueMoment(of='field:expires', days=-30)   # thirty days before it expires
DueMoment(of='field:expires', days=0)     # the day it expires
DueMoment(of='state', days=7)             # a week in its state

# 30, 7 and 1 days before, each at nine in the morning in Amsterdam
reminders = [DueMoment(of='field:expires', days=d, at='09:00', zone='Europe/Amsterdam') for d in (-30, -7, -1)]
```

```typescript
import type { DueMoment } from "@ignite-ember/doc-chain";

const before: DueMoment = { of: "field:expires", days: -30 };   // thirty days before it expires
const on: DueMoment = { of: "field:expires", days: 0 };         // the day it expires
const inState: DueMoment = { of: "state", days: 7 };            // a week in its state

// 30, 7 and 1 days before, each at nine in the morning in Amsterdam
const reminders: DueMoment[] = [-30, -7, -1].map((days) => ({ of: "field:expires", days, at: "09:00", zone: "Europe/Amsterdam" }));
```

`every_days` (1 to 365) brings the moment back that many days later, for as long as the document still meets the watch:

```python
DueMoment(of='field:due_date', days=1, every_days=7)   # a day after it was due, then every week until it is closed
DueMoment(of='field:review', days=0, late=True)         # on the review date; told at once if it is already past
```

```typescript
import type { DueMoment } from "@ignite-ember/doc-chain";

const overdue: DueMoment = { of: "field:due_date", days: 1, every_days: 7 };   // a day after it was due, then every week until it is closed
const review: DueMoment = { of: "field:review", days: 0, late: true };          // on the review date; told at once if it is already past
```

The event is `due`, said once for each moment when it comes **and** the document meets the watch's condition then, and again at each repeat while it still does. A watch with no condition tells of every document in its scope. A risk closed before its review date gives no `due` event, because it no longer meets `state is open`.

```python
async for batch in doc_chain.follow_watches(after=cursor):
    for event in batch.events:
        if event.event == 'due':
            await remind(event.slug)
```

```typescript
for await (const batch of docChain.followWatches(cursor)) {
  for (const event of batch.events ?? []) {
    if (event.event === "due") {
      await remind(event.slug);
    }
  }
}
```

## When it fires

- **On time, give or take half a minute.** DocChain keeps each document's next moment and looks for the ones that have come every 30 seconds. It does not wait for a daily run.
- **A moved date moves the moment.** Changing the date, or moving the document to another state, sets its moment again.
- **Not for the past, unless it is late.** A moment already past when the watch is made, or when the date is written, is not announced, as a document that already meets a watch when it is made is recorded, not announced. With `every_days`, it comes at its next repeat instead. With `late=True`, it is told at once, once: a risk recorded today with a review date last week is told now, and a later version with the same date tells nothing more; another past date is told again. Set it on a watch whose condition keeps the documents already past few (open, not closed): made over many of them, it tells each at once.
- **No bursts.** A repeating moment that stops and starts again (the document stops meeting the watch, then meets it again) comes at its next repeat after now, never as the ones it missed.
- **Only while it still meets the condition.** When a moment comes, DocChain asks once more whether the document meets the watch; one that no longer does gives no event.
- **Each event names its moment.** A `due` event carries `moment`: its place in the watch's `due` list (`index`), and the `of` and `days` it counted from, in the events you pull and in a webhook's batch. Two moments of one document that come together are two events, each naming its own. Every other event's `moment` is null.

```python
batch = await doc_chain.watches.events(after=cursor)
for event in batch.events:
    if event.moment is not None:
        print(event.slug, event.moment.index, event.moment.of, event.moment.days)
```

```typescript
const due = await docChain.watches.events({ after: cursor });
for (const event of due.events ?? []) {
  if (event.moment) console.log(event.slug, event.moment.index, event.moment.of, event.moment.days);
}
```

## What it costs

Nothing scans every document. Each write keeps the next moment of the documents a `due` watch looks at, and only those that meet it, so the store holds at most one row per document for each of a watch's moments, and none once it has passed.

`due` events are watch events like any other: read with a pull or the stream, sent to a [webhook](/docs/docchain/webhooks), and kept for the organisation's [replay window](/docs/docchain/watches#the-organisations-window).
