Every cap DocChain holds, what happens at it, and a few rules that are easy to miss. Each is checked when it's reached: a request past one is refused with a sentence naming it, never cut short silently.

## Types and access

| What | Limit |
|---|---|
| Access rules on one type | 100 |
| A type's own actions | 50 |
| Parts of one rule's condition (`all`, `any`, `not`, comparisons) | 50 |
| Carrying rules in one project | 100 (a walk over 10 hops is kept, with a warning) |
| A computed field's expression | 500 characters |
| Filterable fields across an organisation's types | 300: each is an index in its graph |
| Approval stages on one policy | 10 |

- **One role per person.** A rule's `role:` names a person's organisation role in igni, and each person has one (`admin` or `member`). Use [groups](/docs/docchain/groups) for anything finer.
- **A person field in a table column grants nothing.** Only a type's top-level person fields grant access or are named by `field:` rules; a person in a table's row is a value, not a grant.
- **Unknown fields are refused.** A typed document's version that names a field its type doesn't have is refused (`422`), never kept silently.

## Reading

| What | Limit |
|---|---|
| Cypher from your code | up to 10,000 rows (1,000 unless you ask), whole values, 30 seconds |
| The archivist's Cypher | 200 rows, each cell cut to 600 characters, 10 seconds |
| A query over everything a reader may see, at once | 3 per organisation, 2 per person, 4 per graph server; past that a query waits up to 5 seconds, then is answered `429` with `Retry-After` |
| An export | up to 1,000,000 documents; kept for a day; read only by whoever started it |

The heavy-read counts are an install's settings: these are their defaults.

## Writing

| What | Limit |
|---|---|
| Items in one bulk call | 1,000 |
| A deleted list, or bulk undelete or purge | 1,000 at a time |

- **What tells of a change is written with it.** A watch's event is written in the same transaction as the change that caused it, so a change is never told of twice or missed; delivery follows the commit.

## Watches

| What | Limit |
|---|---|
| Moments on one watch | 50 |
| The replay window: how long events can be pulled again | 7 days unless the organisation's admin changes it, from 1 to 90 |
| Events in one pull | 200 by default, 1,000 at most |
