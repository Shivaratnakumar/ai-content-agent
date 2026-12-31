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
