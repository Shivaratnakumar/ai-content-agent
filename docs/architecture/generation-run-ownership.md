# GenerationRun ownership model

## Fields
| Field | Purpose |
|---|---|
| `idempotencyKey` | Unique logical scheduled generation identity |
| `status` | `RUNNING`, `FAILED`, `COMPLETED` |
| `attemptCount` | Fencing version incremented for each successful claim |
| `lastAttemptAt` | Start time of latest attempt |
| `leaseExpiresAt` | Deadline for current owner; nullable for legacy/completed runs |
| `jobId` | Associated BullMQ delivery identifier |
| `completedAt` | Completion/failure timestamp |
| `errorMessage` | Last failure reason; cleared on reclaim/success |

## Ownership invariants
1. At most one conditional reservation wins for a given idempotency key and attempt version.
2. A valid lease blocks concurrent reclamation.
3. A newer attempt version invalidates writes from an older attempt.
4. Completion and post insertion occur atomically.
5. Completed runs reuse their existing post.
6. An expired lease allows a *candidate* reclaim, not proof the old process has stopped; fencing remains necessary.

## Data model change
Added `leaseExpiresAt DateTime?` to the existing Prisma `GenerationRun` model via `add_generation_lease` migration. No existing fields should be removed.
