# Architecture overview

## Components
- **Express API:** topic/post management, manual enqueue, job inspection, agent endpoints.
- **Agent orchestrator:** coordinates research, angle selection, writing, review/revision and persistence.
- **BullMQ queue + Redis:** holds background job state and recurring schedules.
- **Worker:** processes queued jobs using `runContentAgent`.
- **PostgreSQL + Prisma:** source of truth for topics, posts, runs and idempotency keys.
- **OpenAI API:** generation and research integration. Model output is not automatically trusted.

## Process boundaries
The API, worker and scheduler registration script are distinct processes. A scheduler registration run exits; a worker must remain running to process jobs. The database transaction spans post creation and run completion, not external LLM requests.

## Design principles
- Human approval is separate from AI review.
- PostgreSQL enforces uniqueness for scheduled idempotency.
- BullMQ job completion alone does not prove exactly-once business execution.
- Web content is untrusted and should be checked against citations.

See [system architecture](system-architecture.md), [database](database-design.md), and [ADRs](../adr/).
