# Roadmap

## Completed / observed
- Milestone 1: OpenAI-powered structured post generation.
- Milestone 2: PostgreSQL topic/post persistence and approval.
- Milestone 3: Research, angle selection, review/revision and orchestration.
- Milestone 4.1: Redis/BullMQ queue and worker.
- Milestone 4.2: Daily scheduler implementation; scheduled execution observed.
- Milestone 4.3: Scheduled/manual execution context and daily idempotency key.

## Implemented, verification pending
- Milestone 4.3: Job/run correlation, scheduled/manual metadata and daily idempotency.
## Milestone 4.4: Partially complete
**Implemented and verified**
- Failed scheduled-run reclaim and successful retry via explicit test invocation.
- Completed scheduled-run reuse without another post.
- Concurrent reservation with one winner.
- Attempt tracking and version-checked database writes.

**Not yet implemented or verified**
- Automatic BullMQ retries and backoff (still `attempts: 1`).
- Retry classification for transient vs permanent errors.
- Heartbeat, stale RUNNING recovery, safe takeover and lease/fencing tests.
- End-to-end worker crash / lost-lock test.

## Next
- Finish Milestone 4.4 safety and recovery, then Milestone 4.5 monitoring and usage/cost reporting.

## Planned
- Milestone 4.5: Monitoring, metrics, alerts, usage/cost reporting.
- Authentication, rate limiting, source verification improvements.
- Angular UI for topic management, review and approval.
- Optional LinkedIn publishing only after permissions and safeguards.
- CI/CD, deployment, backups and production operations.
