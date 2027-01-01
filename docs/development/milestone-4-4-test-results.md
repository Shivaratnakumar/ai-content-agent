# Milestone 4.4 verification record

**Evidence:** User reported successful local runs; this document is not an independently executed CI report.

| Test | Reported result | Evidence/qualification |
|---|---|---|
| Retry FAILED scheduled run | Passed | Same run reclaimed and completed |
| Reuse COMPLETED run | Passed | Same run/post reused |
| Concurrent reservations | Passed | One execution claim |
| BullMQ retry mechanism | Passed | Isolated queue test |
| Scheduler retry configuration | Passed | 3 attempts and exponential backoff |
| End-to-end automatic retry | Passed | First research call injected failure, second succeeded |
| Lease schema and migration | Passed | `leaseExpiresAt` present |
| Expired lease reservation | Passed | Conditional reclaim and attempt increment |
| Worker crash after reservation | Passed | BullMQ `JOB_STALLED`, Worker B reclaimed and completed |
| Early-redelivery handling | Passed | Application-level simulated valid lease, then reclaim |
| Stale-worker fencing | Passed | Stale conditional update rejected; no post created |

## Crash-test evidence
- Topic: Forward Deployed Engineer (`229beab8-0f55-4dc5-8aa6-13740c21c828`)
- BullMQ job ID: `1`
- GenerationRun ID: `a1ac7c68-7d3a-49ca-b3e1-dee2ba7b4670`
- Post ID: `83d471ed-0022-4d4e-9d10-e55572d0c982`
- Reclaim: attempt version 1 -> 2
- Logs: `JOB_STALLED`, `Expired generation reclaimed`, `Generation completed`, `Heartbeat stopped`, `JOB_COMPLETED`
- Research source count: 4; review passed; revisions: 0.

## Post-test SQL verification
```sql
SELECT gr.id, gr.status, gr."attemptCount", gr."leaseExpiresAt",
       gr."completedAt", gr."errorMessage", COUNT(p.id) AS post_count
FROM "GenerationRun" gr
LEFT JOIN "Post" p ON p."generationRunId" = gr.id
WHERE gr.id = 'a1ac7c68-7d3a-49ca-b3e1-dee2ba7b4670'
GROUP BY gr.id, gr.status, gr."attemptCount", gr."leaseExpiresAt",
         gr."completedAt", gr."errorMessage";
```
Expected: `COMPLETED`, attempt 2, lease NULL, one post, no error. Database result was requested after the log evidence; do not claim it was independently observed unless confirmed.

## Remaining production-hardening tests
1. Real stalled redelivery *before* database lease expiry.
2. Suspended worker resumes after another worker claims ownership.
3. DB connectivity loss during heartbeat, lease renewal races, and clock skew.
4. Long-running jobs exceeding lease wait bounds; nonblocking deferral.
5. Redis outages and lock-renewal failure under load.
