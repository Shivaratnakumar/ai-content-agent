# Retry reservation and recovery workflow (Milestone 4.4)

## Current verified behavior

```mermaid
flowchart TD
  A[Scheduled context and daily key] --> B[Attempt to create GenerationRun]
  B -->|New key| E[EXECUTE, attemptCount 1]
  B -->|Unique key exists| C{Existing status?}
  C -->|COMPLETED with Post| R[REUSE same run and post]
  C -->|RUNNING| I[IN_PROGRESS; no AI work]
  C -->|FAILED| D[Conditional FAILED to RUNNING update]
  D -->|count = 1| E2[EXECUTE; increment attemptCount]
  D -->|count = 0| I
  E --> F[Research, select, write, review]
  E2 --> F
  F --> G{Outcome}
  G -->|Success| H[Transaction: conditional version check + save Post + COMPLETED]
  G -->|Error| J[Conditional version check + FAILED]
```

## Reservation outcomes
- `EXECUTE`: This attempt may run the AI workflow.
- `REUSE`: Return existing completed run and post without calling OpenAI.
- `IN_PROGRESS`: Another attempt owns the logical run. The current orchestrator throws `GENERATION_ALREADY_IN_PROGRESS`; queue handling for this case is not yet finalized.

## Version check
Final writes filter by run ID, `status = RUNNING` and `attemptCount = reserved attemptVersion`. If another attempt has changed the version, the older attempt cannot complete the run through that transaction.

## Tests completed
1. Existing FAILED scheduled run reclaimed and completed; same run ID, one linked post.
2. Completed-run replay returned the same run/post and unchanged attempt count.
3. Two concurrent reservation calls with one temporary key returned one EXECUTE and one IN_PROGRESS; only one run was created.

## What these tests do not prove
- Worker crash recovery while status remains RUNNING.
- Safe lease expiration and takeover when a previous worker may still be alive.
- Full BullMQ automatic retry behavior or duplicate prevention across every external side effect.

## Next design work
Add heartbeat/lease, safe ownership transfer and recovery tests; classify transient vs permanent failures; then enable bounded queue retries with backoff.


# Generation retry and recovery (Milestone 4.4)

## Scope
Daily scheduled content generation uses BullMQ for delivery and PostgreSQL/Prisma for logical generation ownership. Draft posts require manual approval. This document reflects implemented code and user-reported tests, not a production reliability certification.

## State transitions
- New scheduled idempotency key: create `GenerationRun` in `RUNNING`, `attemptCount = 1`, with a lease expiry.
- `FAILED`: conditional claim changes status to `RUNNING`, increments attempt version, resets error and assigns a new lease.
- `COMPLETED`: reuse the associated post without generating again.
- `RUNNING`, valid lease: reject concurrent reservation (`IN_PROGRESS`). The lease-aware worker helper polls within a bounded wait.
- `RUNNING`, expired lease: conditional claim increments attempt version and assigns a new lease.
- `RUNNING`, missing lease: treat as legacy; do not reclaim automatically.
- Success: in one Prisma transaction, conditional ownership update completes the run and creates one draft Post; clear lease.
- Failure: conditional update records `FAILED` only if the attempt still owns the run; clear lease.

## Flow
```mermaid
flowchart TD
  A[Job delivered] --> B[Reserve by idempotency key]
  B --> C{Run state}
  C -->|New or FAILED| D[Claim and set lease]
  C -->|COMPLETED| E[Return existing post]
  C -->|RUNNING with valid lease| F[IN_PROGRESS; bounded polling]
  C -->|RUNNING with expired lease| G[Conditional reclaim; increment attempt]
  C -->|RUNNING without lease| H[Legacy: no automatic reclaim]
  F --> B
  G --> D
  D --> I[Research, select, write, review]
  I --> J{Outcome}
  J -->|Transient failure| K[Record FAILED; BullMQ may retry]
  J -->|Success| L[Ownership-fenced transaction]
  L --> M[COMPLETED and one DRAFT post]
```

## Operational settings
- Scheduled BullMQ jobs: 3 total attempts, exponential backoff beginning at 30,000 ms.
- Manual jobs: default 1 attempt.
- Database lease: 120,000 ms; heartbeat interval 30,000 ms.
- Worker: concurrency 1; lock duration 120,000 ms; lock renew time 30,000 ms; stalled interval 30,000 ms; max stalled count 1.
- Lease-aware polling: 2,000 ms interval, maximum 180,000 ms.

## Important limitations
- BullMQ's stalled-job redelivery and database lease expiry are separate; neither alone guarantees end-to-end completion.
- Bounded polling occupies a worker slot and may time out when a legitimate job retains its lease.
- Heartbeat errors are logged and ownership is treated as uncertain; recovery from prolonged DB/Redis outages is not fully tested.
- Real early BullMQ redelivery while a lease remains valid was simulated at the application layer, not observed in a real crash test.
- Stale-worker fencing was tested through conditional DB operations, not a real paused worker resuming mid-AI request.
- The isolated crash test covered a crash after reservation and before research, not a mid-request crash.
