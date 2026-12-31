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

# Testing guide

## Build and baseline
From `apps/api`, run `npm run build`. Verify Docker PostgreSQL/Redis, topic API, manual queue processing, draft persistence and scheduler inspection.

## Milestone 4.4 tests verified
### 1. Failed-run recovery
Script: `src/scripts/test-failed-retry.ts` (local development fixture). Reuse the exact scheduled context of a FAILED run. Assert the same run ID, incremented attemptCount, status COMPLETED on success, and one linked post.

### 2. Completed-run reuse
Script: `src/scripts/test-completed-reuse.ts`. Invoke with the exact context of an already COMPLETED scheduled run. Assert unchanged run/post IDs, unchanged attemptCount, one linked post and no research execution.

### 3. Concurrent reservation
Script: `src/scripts/test-concurrent-reservation.ts`. Use a unique synthetic test idempotency key; call `reserveGeneration()` twice concurrently. Assert exactly one EXECUTE, one IN_PROGRESS, one run and attemptCount 1. Clean up only the test record.

## Suggested command
```powershell
cd D:\ai-content-agent\apps\api
npx tsx src/scripts/test-completed-reuse.ts
npx tsx src/scripts/test-concurrent-reservation.ts
```

**Do not rerun the failed-retry script against a now COMPLETED run:** its precondition deliberately requires FAILED.

## Still required before automatic retries
- Inject a deterministic transient research failure and verify multiple BullMQ attempts.
- Test permanent errors do not retry.
- Test stale RUNNING recovery, ownership transfer and an old worker finishing late.
- Inspect database and queue status after simulated Redis disconnect / lock loss.

Real OpenAI calls can incur charges. Prefer mocked integrations for repeatable automated tests.

