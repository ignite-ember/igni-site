**Webhooks** deliver events from watches to your own backend. The service calls your endpoint, and you decide what to do with the events.

## Setting up a webhook

Attach a webhook to a watch:

```python
from igni_artifacts_client.models import WebhookSet

hook = await dc.watches.set_webhook(watch.id, WebhookSet(
    url='https://backend.acme.example/docchain',
))

# hook.secret is shown once; store it somewhere safe
print(hook.secret)  # 'wh_sk_...' — never shown again
```

The secret is returned once. Store it in a secure location; you need it to verify incoming requests. Retrieve it from wherever you stored it when processing webhook calls.

## The webhook call

When a watch fires, the service POSTs a JSON batch to the webhook URL:

```json
{
  "events": [
    {
      "seq": 41823,
      "watch_id": "w-abc123",
      "event": "entering",
      "document_id": "d-def456",
      "slug": "9abc123def456789...",
      "n": 7,
      "at": "2026-12-20T09:14:03Z",
      "recipients": [
        {"user_id": "alice@acme.test", "name": "Alice"},
        {"kind": "group", "id": "engineering", "name": "Engineering"}
      ]
    }
  ],
  "batch_id": "b-xyz789"
}
```

**Headers:**

- `X-DocChain-Signature`: signature for verification (see below).
- `Idempotency-Key`: same batch is never delivered twice; this key is stable per batch.

**Recipients** (`recipients`) are resolved at delivery and checked against the watch owner's access. Only people, apps, end users and groups that the owner may read are included. This may be fewer than the `notify` subjects if access has changed.

## Verification

Verify the signature using `verify_webhook`:

```python
from igni_artifacts_client import verify_webhook, WebhookRejected

try:
    batch = verify_webhook(raw_body, headers['X-DocChain-Signature'], load_secret())
except WebhookRejected:
    return 401

for event in batch.events:
    if event_already_processed(event.batch_id, event.seq):
        continue  # skip, already handled
    await handle_event(event)
```

**Signature format:** `t=<unix>,v1=<hex>`

The signature is an HMAC-SHA256 of the timestamp and body:

```python
import hmac
import hashlib

t, v1 = signature.split(',')
expected = hmac.new(
    secret.encode(),
    (t + '.' + raw_body).encode(),
    hashlib.sha256,
).hexdigest()
if v1 != expected:
    raise WebhookRejected('signature mismatch')

# Check the timestamp is within 300 seconds (5 minutes)
import time
unix_time = int(t)
if abs(time.time() - unix_time) > 300:
    raise WebhookRejected('timestamp too old')
```

The 300-second tolerance protects against clock skew and old replays.

## Reliability

**Batches up to 100 events.** Events are batched and delivered together.

**Idempotency.** Each batch has an `Idempotency-Key`. The service delivers it at least once; store the key (and the `seq` of each event) to deduplicate if the same batch is delivered again.

**Retries.** If the endpoint returns any status other than 2xx, the service retries with exponential backoff: 10 s, 20 s, 40 s, 80 s, 160 s, 320 s, 640 s, 1280 s. After 24 hours of failures, delivery is abandoned.

**What is always refused:** the service never delivers events to unencrypted HTTP (`http://`), localhost (`127.0.0.1`, `::1`, `localhost`) or private RFC1918 addresses (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`). HTTPS is required for public delivery.

For testing, use an external webhook service or tunnel (`ngrok`, `cloudflare-tunnel`, etc.) to route events to your local machine over HTTPS.

**Redirects are not followed.** The endpoint must be the final URL.

## Pausing and resuming

Pausing a watch stops new webhook deliveries. Resuming records what meets the condition at that moment, not a backlog of changes while it was paused.

## Changing a webhook

Replace the webhook URL or regenerate the secret:

```python
hook = await dc.watches.set_webhook(watch.id, WebhookSet(url='https://new.example.com/docchain'))
# Same as above: the secret is shown once
```

The old URL is no longer called. The new secret is different from the old one; update your endpoint to use it.

## Receiving the event

Your endpoint should:

1. Verify the signature immediately.
2. Check the timestamp (within 300 seconds).
3. Store the `Idempotency-Key` and check it against previous deliveries.
4. Process each event (open a ticket, update a status, etc.).
5. Return `200 OK` immediately.

The service retries on 5xx and timeouts; return `200` quickly even if your backend work is async.

```python
@app.post('/docchain')
async def webhook(request):
    try:
        batch = verify_webhook(request.body, request.headers['X-DocChain-Signature'], load_secret())
    except WebhookRejected:
        return Response(status=401)

    if db.idempotency_key_seen(batch.batch_id):
        return Response(status=200)
    
    db.record_idempotency_key(batch.batch_id)
    
    for event in batch.events:
        # your work here
        await handle_event(event)
    
    return Response(status=200)
```

Since you return `200` before all work is done, it is safe to do async work (spawn a task, queue to Celery, etc.) after returning.
