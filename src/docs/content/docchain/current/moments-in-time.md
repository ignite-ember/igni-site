**Moments in time** tell you when a future date arrives, or when a document will reach a future date. A watch can tell of a moment instead of a document change.

## Defining a moment

A moment in time is specified in a watch's `due` field:

```python
from igni_artifacts_client.models import DueMoment

watch = await dc.watches.create(NewWatch(
    name='Contracts expiring in 30 days',
    project_id=project,
    type_id=contract_type,
    due=DueMoment(of='field:expiry', days=30),
    notify=['group:<legal>'],
))
```

A moment names:

- **`of`:** a date field or the entry into a state.
  - `'field:<name>'`: a date or datetime field on the document (e.g., `'field:expiry'`).
  - `'state:<name>'`: the document entered the state (e.g., `'state:open'`). The event tells of the number of days since entry.
- **`days`:** the number of days before (negative) or after (positive) that moment.
  - `days=-30`: "30 days before the date" (warning period).
  - `days=0`: "on the date itself" (deadline).
  - `days=30`: "30 days after the date" (follow-up).

## Events

When a moment arrives, the event's `event` is `due` instead of `entering` or `leaving`:

```json
{
  "event": "due",
  "document_id": "d-123",
  "details": {
    "of": "field:expiry",
    "value": "2027-01-20",
    "days": 30
  }
}
```

For a state entry moment, the event carries how many days ago the entry was (if positive, it means the state was entered in the past).

## Triggers

**Day boundaries.** The service checks moments once per day, at midnight UTC (or whenever the job runs). An event is written when the moment reaches its day, not at an exact time.

A document that enters `'state:open'` today fires a `days=0` event today, and a `days=30` event 30 days from now.

## In the replay window

Events fired for moments are kept in the same replay window as change events (default 7 days). They can be missed if not polled within the window, so watch the stream or poll regularly if you need them all.

## Practical examples

**Contract expiry reminders:**

```python
watch = await dc.watches.create(NewWatch(
    name='Contracts expiring soon',
    project_id=project,
    due=DueMoment(of='field:expiry', days=-30),  # 30 days before expiry
    notify=['group:<legal>'],
))
```

**Review due date:**

```python
watch = await dc.watches.create(NewWatch(
    name='Assessments reaching deadline',
    project_id=project,
    type_id=assessment_type,
    due=DueMoment(of='state:open', days=14),  # 2 weeks after entering open
    notify=['field:owner'],
))
```

**Follow-up after resolution:**

```python
watch = await dc.watches.create(NewWatch(
    name='Risks closed for 30 days',
    project_id=project,
    type_id=risk_type,
    due=DueMoment(of='state:closed', days=30),  # 30 days after closure
    notify=['group:<audit>'],
))
```
