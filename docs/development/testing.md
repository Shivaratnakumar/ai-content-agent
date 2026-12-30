# Testing guide

## Minimum checks
1. Run `npm run build` from `apps/api`.
2. Verify Docker services and Redis PING.
3. Create/list a topic via API.
4. Call `/api/agents/run` and verify `GenerationRun` plus `Post` records.
5. Enqueue via `/api/content-jobs`; poll job status until completed or failed.
6. Inspect `/api/agents/runs` and verify job ID, trigger type and linked post.
7. Inspect `/api/content-jobs/schedules` for cron and timezone.
8. Verify DRAFT -> APPROVED/REJECTED transitions and conflict on repeat transition.

## Idempotency test (not yet marked verified)
Invoke the agent twice with **identical scheduled execution context**, not two manual queue requests. Assert the second invocation reuses the original run/post ID, with no second post. Test simultaneous calls and failed-run behavior separately. Current implementation intentionally blocks retry after FAILED.

## Suggested automated test coverage
- Zod request validation; missing/inactive topics.
- `getISTDate` around UTC/IST midnight.
- Duplicate unique-key handling, including concurrent workers.
- Writer/reviewer revision cap and review policy.
- Worker failure/lock-loss recovery and database atomicity.

Avoid frequent live LLM calls in tests; mock external APIs and keep a small opt-in integration suite.
