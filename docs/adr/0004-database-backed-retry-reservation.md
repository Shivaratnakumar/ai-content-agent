# ADR-0004: PostgreSQL-backed retry reservation and version-checked completion

**Status:** Accepted for current prototype; stale-run recovery pending.

## Context
BullMQ may reprocess jobs after lock loss. A unique daily key prevents duplicate creation but the original implementation also blocked retry after a FAILED generation. A December 2026 scheduled research run failed with `Connection error.` and required manual recovery.

## Decision
- Retain a unique daily idempotency key in PostgreSQL.
- Extract `reserveGeneration()` to return EXECUTE, REUSE or IN_PROGRESS.
- Allow atomic FAILED -> RUNNING claim using conditional `updateMany`.
- Increment `attemptCount` on claim and check it during completion and failure updates.
- Keep the post creation and COMPLETED status update in a short database transaction.
- Keep BullMQ at `attempts: 1` until safe automatic retry handling is verified.

## Consequences
Completed results can be reused and known FAILED runs retried without creating another logical generation. Concurrent reservation is protected by a database constraint and conditional update. A crashed worker can still leave RUNNING state indefinitely; heartbeat, lease and fencing design remain necessary before automatic recovery.

## Alternatives considered
- Rely only on BullMQ job IDs: insufficient for database business idempotency.
- Delete failed runs and create new ones: loses failure history and risks duplicate work.
- Unconditionally reset RUNNING after a timeout: unsafe if original worker is still alive.
