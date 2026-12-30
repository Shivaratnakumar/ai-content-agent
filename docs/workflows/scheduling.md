# Scheduling and background processing

```mermaid
sequenceDiagram
  participant S as Scheduler registration
  participant R as Redis/BullMQ
  participant W as Worker
  participant A as Agent
  participant D as PostgreSQL
  S->>R: Upsert daily schedule (09:00 Asia/Kolkata)
  R-->>W: Due job
  W->>A: runContentAgent(topicId, context)
  A->>D: Reserve unique daily key
  alt Key already completed
    D-->>A: Existing run/post
  else New reservation
    A->>A: Research, select, write, review
    A->>D: Save post and complete run
  end
  A-->>W: Run/post result
  W->>R: Complete job
```

## Important behavior
- Cron: `0 9 * * *`, timezone `Asia/Kolkata`.
- Register schedules with `npm run scheduler:register`; rerun after topic activation changes.
- Worker must be running for processing.
- Scheduled job IDs currently use a `repeat:` prefix and a timestamp suffix; parsing that is a temporary implementation assumption.
- Manual queue jobs intentionally bypass daily uniqueness.
- `idempotencyKey` blocks concurrent duplicate scheduled runs; failed/stale-run recovery is not implemented.
- Missing locks can cause reprocessing. Inspect job logs, Redis connectivity, and generation runs.

## Incident note
On December 30, 2026, a job due at 09:00 IST was observed executing later. One run failed with `Connection error.` and another completed. A missing-lock warning was observed. The exact cause of delay/lock loss was not established. Preserve this as an investigation, not a resolved incident.
