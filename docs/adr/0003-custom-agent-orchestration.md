# ADR-0003: Custom TypeScript agent orchestration

**Status:** Accepted

## Context
The project aims to teach and expose the mechanics of research, selection, writing, review and revision.

## Decision
Implement an explicit TypeScript orchestration service before introducing a framework such as LangGraph.

## Consequences
Stages are understandable and independently testable, but the application owns state transitions, retries, telemetry and recovery logic.
