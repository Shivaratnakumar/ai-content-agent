# ADR-0002: BullMQ and Redis for background processing

**Status:** Accepted

## Context
Research and LLM calls should not block HTTP requests, and generation needs recurring schedules.

## Decision
Use BullMQ backed by Redis, with separate API producer, worker and scheduler-registration process.

## Alternatives
Synchronous HTTP generation only; cron invoking an HTTP endpoint directly.

## Consequences
Improves separation and job visibility, but introduces Redis operations, job locks, at-least-once execution and application-level idempotency requirements.
