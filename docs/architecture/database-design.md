# Database design

```mermaid
erDiagram
  Topic ||--o{ Post : has
  Topic ||--o{ GenerationRun : executes
  GenerationRun o|--o| Post : produces
  Topic {
    string id PK
    string name
    string audience
    string tone
    boolean isActive
  }
  Post {
    string id PK
    string topicId FK
    string generationRunId FK
    string title
    string angle
    string content
    string status
    boolean reviewPassed
  }
  GenerationRun {
    string id PK
    string topicId FK
    string jobId
    string triggerType
    string scheduledDate
    string idempotencyKey UK
    string status
    int attemptCount
    datetime lastAttemptAt
    datetime startedAt
    datetime completedAt
  }
```

## Notes
- `Topic` has many `Post` and `GenerationRun` records.
- `Post.generationRunId` is optional and unique, preserving earlier posts.
- `GenerationRun.idempotencyKey` is nullable and unique; manual runs can omit it.
- Status values: `Post` = DRAFT/APPROVED/REJECTED; `GenerationRun` = RUNNING/COMPLETED/FAILED.
- Research sources and review results are JSON fields.
- Prisma `DateTime` currently maps to PostgreSQL timestamp without time zone. Interpret stored times consistently; use explicit timezone conversion when displaying IST.

## Retry-related fields
- `idempotencyKey String? @unique`: one logical scheduled generation per topic/IST date; manual generations omit it.
- `attemptCount Int @default(0)`: incremented when a failed run is claimed for retry. Existing historical rows may have zero.
- `lastAttemptAt DateTime?`: most recent reservation attempt time.
- `Post.generationRunId String? @unique`: prevents more than one post linked to the same generation run.

The `GenerationRun` status transitions are RUNNING, FAILED, COMPLETED. The database is authoritative for idempotency, not the BullMQ job ID alone.

The checked-in Prisma schema is authoritative if this document differs from code.
