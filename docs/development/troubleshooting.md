# Troubleshooting

## Docker command not found
Install Docker Desktop, open a new terminal, verify `docker --version`. On Windows, enable firmware virtualization and WSL 2 if required.

## PostgreSQL port already in use
Local Windows PostgreSQL may occupy 5432; this project used host port 5433. Inspect `docker ps -a` and `Get-NetTCPConnection -LocalPort 5433`. Do not remove database volumes to solve a port conflict.

## Prisma P1000 authentication
Check `DATABASE_URL`, actual database user/password and which PostgreSQL instance listens on the host port. Test using `psql` before modifying Prisma.

## Prisma P1012 schema syntax
Keep Prisma `@relation(fields: [...], references: [...])` on one line; validate with `npx prisma validate`.

## Prisma EPERM on Windows
Stop API/worker processes holding `query_engine-windows.dll.node`, regenerate Prisma Client, restart TypeScript server if types remain stale. Do not delete DB volumes.

## Prisma types missing new fields
Confirm `schema.prisma` and migration, run `npx prisma generate` after stopping Node processes, then `npm run build`.

## BullMQ RedisOptions mismatch
Use BullMQ's `ConnectionOptions` for Queue/Worker config; producer should fail promptly on Redis outage while worker may retry Redis connectivity.

## Missing lock / moveToFinished
Inspect Redis connectivity, CPU/event-loop blocking, lock renewal and Redis eviction policy (`noeviction`). A job can be reprocessed; inspect `GenerationRun` and `Post` rather than assuming exactly-once.

## Timestamp confusion
Database uses UTC session timezone and `timestamp without time zone`; show IST explicitly in queries/UI. Job due time and actual processing start are distinct. Record both.

## Scheduled run failed with Connection error
Inspect agent stage logs and dependency-specific errors; the generic message alone cannot identify the failing service.


## Scheduled research fails with Connection error
Inspect `GenerationRun.errorMessage` and agent stage logs. An error during research does not identify the precise network cause. Keep error metadata without exposing credentials.

## Failed scheduled run does not retry
BullMQ currently uses `attempts: 1`. Application-level retry is available through reusing the exact scheduled context for an existing FAILED run. Do not increase queue attempts until worker ownership handling is tested.

## Generation already in progress
Another attempt owns the same daily idempotency key. Do not force a second run. Inspect status, attemptCount, job ID and worker health.

## Prisma client missing attemptCount
Stop API/worker on Windows; check schema and migration, run `npx prisma generate`, restart TS server, then build.

## Missing BullMQ lock
Investigate event-loop stalls, Redis connectivity, eviction policy and worker availability. A completed queue state does not prove exactly-once execution.

## Timestamp mismatch
Distinguish scheduled due time (IST) from actual worker start and PostgreSQL timestamps. Use explicit timezone conversions; do not infer delays from database dates without checking job ID and logs.

## Docker and Prisma setup
Check PostgreSQL host port (commonly 5433 in this project) versus local Windows PostgreSQL, Redis port 6379, and the correct `.env`. Never delete Docker volumes to fix a connection error.
