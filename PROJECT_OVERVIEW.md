# AI Content Agent

A research-driven application for generating reviewable technical LinkedIn drafts about configurable topics, such as Forward Deployed Engineering.

> **Status:** Backend prototype. Human approval required; automatic LinkedIn publishing is not implemented. Daily scheduling exists, but delivery reliability and idempotency require further testing.

## Features
- Configure topics, audiences and writing tones.
- Research topics using an LLM with web search.
- Select angles using research and prior post history.
- Write, review and revise posts.
- Save posts and execution history in PostgreSQL.
- Queue generation with BullMQ/Redis and schedule daily jobs at 09:00 Asia/Kolkata.
- Approve or reject drafts manually via API.

## Quick start
See [local setup](docs/development/local-setup.md). In brief: start PostgreSQL and Redis, configure `apps/api/.env`, run Prisma migrations, then launch the API and worker separately.

## Documentation map
- [Requirements](docs/requirements/functional-requirements.md) and [non-functional requirements](docs/requirements/non-functional-requirements.md)
- [Architecture](docs/architecture/overview.md), [system diagram](docs/architecture/system-architecture.md), [database](docs/architecture/database-design.md)
- [Content workflow](docs/workflows/content-generation.md), [scheduling](docs/workflows/scheduling.md), [approval](docs/workflows/approval-workflow.md)
- [API reference](docs/api/api-reference.md)
- [Testing](docs/development/testing.md), [troubleshooting](docs/development/troubleshooting.md)
- [Decisions](docs/adr/), [roadmap](docs/roadmap.md), [contributing](CONTRIBUTING.md), [changelog](CHANGELOG.md)

## Current limitations
- No authentication or rate limiting on API routes; **do not expose publicly**.
- LLM review is not independent fact verification.
- Daily idempotency is implemented but recovery from failed/stale runs is not.
- Scheduler registration must be rerun when topic activation changes.
- No Angular UI, automatic publishing or production deployment yet.

## Repository layout
`apps/api` contains the TypeScript API, worker, scheduler, Prisma schema and migrations. `docker-compose.yml` defines local PostgreSQL and Redis. `docs/` contains project documentation. Angular frontend is planned, not assumed present.

## License
No license is declared in this documentation package. Add a LICENSE file only after selecting the intended terms.
