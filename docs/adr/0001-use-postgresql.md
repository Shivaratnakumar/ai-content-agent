# ADR-0001: PostgreSQL and Prisma

**Status:** Accepted

## Context
Topics, posts, approvals, generation runs and uniqueness rules require durable relational state.

## Decision
Use PostgreSQL with Prisma migrations and generated TypeScript client.

## Consequences
Foreign keys and unique constraints support consistency and daily idempotency. Prisma generation must be synchronized after schema changes; Windows may lock its native query engine DLL.
