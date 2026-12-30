# Database design

```mermaid
erDiagram
  Topic ||--o{ Post : has
  Topic ||--o{ GenerationRun : schedules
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

The Prisma schema in `apps/api/prisma/schema.prisma` is authoritative if documentation drifts.
