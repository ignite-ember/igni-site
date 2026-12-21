A **webhook** has DocChain call your backend with a watch's events, instead of your backend pulling them. It is the same events, in the same order, signed so your endpoint knows they came from DocChain.

## Setting one

A watch has at most one webhook. Its owner sets it:

```python
from doc_chain.models import WebhookSet

hook = await doc_chain.watches.set_webhook(watch, WebhookSet(url='https://backend.acme.example/docchain'))
store_secret(hook.secret)      # shown this once
print(hook.webhook.state)      # 'ok'
```

```typescript
const hook = await docChain.watches.setWebhook(watch, { url: "https://backend.acme.example/docchain" });
storeSecret(hook.secret);
```

The answer carries the signing secret, and only this answer does: DocChain keeps it sealed and never shows it again. Lose it, and set the webhook again for a new one.

A new webhook starts from now: it sends the events written after it was set, not the watch's earlier ones.

`doc_chain.watches.remove_webhook(watch)` takes it away; the watch's events stay readable with a pull.

## What your endpoint receives

A `POST` with a JSON body of up to 100 events, oldest first:

```json
{
  "watch_id": "6f1c…",
  "watch_name": "High risks opened",
  "gap": false,
  "events": [
    {
      "seq": 41823,
      "at": "2026-12-20T09:14:03Z",
      "event": "entering",
      "document_id": "3b2e…",
      "slug": "Qm9a…",
      "n": 7,
      "recipients": [
        { "user_id": "u_8f2…", "email": "ana@acme.example" },
        { "user_id": "u_41c…", "email": "cy@acme.example" }
      ],
      "recipients_more": false
    }
  ]
}
```

| Field | Means |
|---|---|
| `event` | `entering`, `leaving`, or `due` for a [moment in time](/docs/docchain/moments-in-time) |
| `slug`, `document_id` | The document. The event holds ids only: read the document with your own access |
| `n` | The version that made the change, when a version did |
| `recipients` | The people the event tells, worked out when the batch is sent: the watch's `notify` subjects turned into people, each one checked against the document's access at that moment (read access, or write access when only `access:write` reached them). At most 1,000 |
| `recipients_more` | There are more than 1,000: page on with `doc_chain.watches.recipients(watch_id, seq, after=<last user_id>)` |
| `gap` | Some events were dropped with the organisation's [replay window](/docs/docchain/watches#the-organisations-window) before they could be sent, for example after the endpoint was down for longer than the window. Read the documents you care about afresh |

The headers:

| Header | Value |
|---|---|
| `X-DocChain-Signature` | `t=<unix seconds>,v1=<hex HMAC-SHA256 of the secret over t + "." + the raw body>` |
| `Idempotency-Key` | `<watch id>:<first seq>-<last seq>`: the same for every retry of this batch |
| `Content-Type` | `application/json` |
| `User-Agent` | `DocChain-Watches` |

## Checking the signature

Check it before trusting a byte of the body. The clients do it for you:

```python
from doc_chain import WebhookRejected, verify_webhook

try:
    batch = verify_webhook(raw_body, headers['X-DocChain-Signature'], load_secret())
except WebhookRejected:
    return 401
```

```typescript
import { verifyWebhook, WebhookRejected } from "@ignite-ember/doc-chain";

const batch = await verifyWebhook(rawBody, headers["x-docchain-signature"], loadSecret());
```

`verify_webhook` refuses a signature that does not match, and one whose timestamp is more than 300 seconds from now (pass `tolerance=` to change that). It returns the batch as a `WebhookBatch`. Use the raw body as received: a body parsed and serialised again no longer matches its signature.

To check it by hand: split the header into `t` and `v1`, compute `hex(HMAC-SHA256(secret, t + "." + raw_body))`, compare it with `v1` in constant time, and refuse a `t` far from now.

## Delivery

**At least once, in order.** A batch is fixed when it is first sent. If your endpoint does not answer with a 2xx within 10 seconds, the same batch is sent again later, with the same `Idempotency-Key`. Keep the keys you have taken and answer 200 to a repeat without doing the work twice. The next batch is sent only after this one is taken.

**Retries.** The wait between attempts doubles from 20 seconds, up to an hour. Every refusal is kept as the webhook's `last_error` (the status your endpoint answered, or why it could not be reached).

**Giving up.** A webhook refused for 24 hours (the install's `watch_webhook_give_up_hours`) is marked `failing` and nothing more is sent. Setting it again, with the same address or a new one, gives it a new secret and starts it from the first event its endpoint has not taken; events dropped with the replay window meanwhile are flagged with `gap`.

```python
webhook = (await doc_chain.watches.get(watch)).webhook
print(webhook.state, webhook.delivered_seq, webhook.delivered_at, webhook.last_error)
```

```typescript
const webhook = (await docChain.watches.get(watch)).webhook;
console.log(webhook?.state, webhook?.delivered_seq, webhook?.delivered_at, webhook?.last_error);
```

An organisation's admins see every watch's webhook, and whether it is failing, on DocChain's site.

**Redirects are not followed.** Give the endpoint's final address.

**Answer fast.** Take the batch, queue the work, answer 200. An endpoint that does the work first risks the 10-second limit and a repeat.

## Where a webhook may point

The install decides with `watch_webhook_networks`:

| Setting | Allows |
|---|---|
| `public` (default) | `https` addresses on the internet only |
| `private` | Addresses inside the private network only, `http` or `https`: for an air-gapped install |
| `any` | Both |

Whatever the setting:

- A URL with a user name or password in it is refused: the signature proves who sent the call.
- Link-local addresses (a cloud's metadata service among them), unspecified, multicast and reserved addresses are never sent to. Neither is this machine's own loopback, unless the setting is `any`.
- The address is checked when the webhook is set, and again on every send against every address its host name resolves to then, so a name that later points somewhere refused is not followed there.

## A full endpoint

```python
from doc_chain import WebhookRejected, verify_webhook

@app.post('/docchain')
async def docchain(request):
    raw = await request.body()
    try:
        batch = verify_webhook(raw, request.headers['X-DocChain-Signature'], load_secret())
    except WebhookRejected:
        return Response(status_code=401)
    key = request.headers['Idempotency-Key']
    if await taken(key):
        return Response(status_code=200)
    for event in batch.events:
        await queue.put((event.slug, [r.email for r in event.recipients]))
    await remember(key)
    return Response(status_code=200)
```

```typescript
import { verifyWebhook, WebhookRejected } from "@ignite-ember/doc-chain";

// An Express-style handler; read the raw body, not parsed JSON, so the signature checks.
async function handle(req: { body: Buffer; header(name: string): string | undefined }, res: { sendStatus(code: number): void }) {
  let batch;
  try {
    batch = await verifyWebhook(req.body, req.header("X-DocChain-Signature") ?? "", loadSecret());
  } catch (error) {
    if (error instanceof WebhookRejected) return res.sendStatus(401);
    throw error;
  }
  const key = req.header("Idempotency-Key") ?? "";
  if (await taken(key)) return res.sendStatus(200);
  for (const event of batch.events) {
    await queue.put([event.slug, event.recipients.map((r) => r.email)]);
  }
  await remember(key);
  res.sendStatus(200);
}
```
