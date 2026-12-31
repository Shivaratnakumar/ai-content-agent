# Changelog

This project uses an **Unreleased** section until versions are tagged. Entries below summarize the implementation described during development; they are not claims of a tagged release.

## [Unreleased]
### Added
- Topic and post CRUD-oriented API flows with draft approval/rejection.
- Research, angle selection, writing, AI review and bounded revision loop.
- PostgreSQL persistence through Prisma, including `GenerationRun` history.
- Redis/BullMQ producer and separate worker process.
- Recurring daily schedules at 09:00 Asia/Kolkata with active-topic synchronization.
- Execution context fields: job ID, trigger type, scheduled date, unique idempotency key.
- API execution-history retrieval.

### Known limitations
- Scheduled idempotency end-to-end verification pending.
- Failed/stale scheduled runs cannot yet be safely recovered automatically.
- A scheduled job showed missing-lock/reprocessing and a `Connection error` in December 2026; root cause not established.
- Public API authentication and LinkedIn publishing are not implemented.

hanges are recorded under **Unreleased** until a version is tagged.

## [Unreleased]
### Added
- Milestone 4.4: `GenerationRun.attemptCount` and `lastAttemptAt` for attempt tracking.
- Atomic reservation service for manual and scheduled generation (`generation-reservation.service.ts`).
- Reuse of an existing completed scheduled generation instead of regenerating a post.
- Conditional FAILED-to-RUNNING reservation for retrying a failed scheduled run.
- Version-checked completion and failure updates using `attemptCount`.
- Development test scripts for failed-run recovery, completed-run reuse, and concurrent reservation.

### Verified
- Retrying an existing FAILED scheduled run reused its original GenerationRun and created one linked post.
- Replaying a COMPLETED scheduled context returned the same run/post without another AI generation.
- Two simultaneous reservation attempts for the same test key resulted in one EXECUTE and one IN_PROGRESS, with one GenerationRun.

### Known limitations
- BullMQ job options remain at `attempts: 1`; automatic retries are **not enabled**.
- Abandoned RUNNING executions are not automatically recovered.
- Reservation concurrency tests do not prove safe recovery under worker crash or Redis lock loss.
- The December 30/31 scheduled-job delays, missing lock, and research connection errors remain under investigation.

### Earlier implementation
- Topics and post approval; OpenAI research, selection, writing and review; Prisma/PostgreSQL persistence; BullMQ/Redis worker and daily scheduler at 09:00 Asia/Kolkata; scheduled/manual execution metadata and unique daily keys.
