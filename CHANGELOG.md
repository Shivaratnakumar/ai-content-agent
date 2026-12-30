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
