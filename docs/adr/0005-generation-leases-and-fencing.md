# ADR 0005: Database leases and attempt-version fencing

**Status:** Accepted for Milestone 4.4; production hardening remains.

## Context
BullMQ may redeliver a job after worker lock loss. PostgreSQL may still show its logical generation as `RUNNING`, so queue redelivery alone cannot safely authorize a second execution.

## Decision
- Use `GenerationRun.idempotencyKey` to identify the logical scheduled generation.
- Use `leaseExpiresAt` to identify potentially abandoned ownership.
- Use `attemptCount` as a monotonically increasing fencing version.
- Claim/reclaim with conditional Prisma `updateMany` operations.
- Renew leases during execution and guard both completion and failure updates by status, attempt version and unexpired lease.
- Create the post and mark the run completed in the same transaction.
- Treat legacy `RUNNING` rows without a lease as not automatically reclaimable.
- On early redelivery, use a bounded lease-aware wait as an interim solution.

## Consequences
**Benefits:** reuses existing runs, rejects stale writes, limits duplicate post creation and supports expired-lease recovery.

**Trade-offs:** polling occupies a worker slot; lease timing and clock skew matter; Redis and PostgreSQL recovery are independent; interrupted network requests and heartbeat failures need additional testing. Avoid presenting this as exactly-once execution; the intended guarantee is fenced database persistence.

## Alternatives considered
- BullMQ locks only: insufficient to coordinate logical database ownership.
- Automatically reclaim every `RUNNING` record: unsafe while original worker remains active.
- Treat `IN_PROGRESS` as unrecoverable: can lose redelivered work.

## Follow-ups
Investigate nonblocking deferral, test prolonged outages, simulate a resumed stale worker, add observability for lease renewal and wait timeouts.
