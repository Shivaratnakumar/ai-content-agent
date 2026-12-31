# AI Content Agent

AI Content Agent is a TypeScript/Express API that generates structured LinkedIn-style posts with the OpenAI Responses API. It accepts a topic and optional target audience, then returns a title, angle, post content, and relevant hashtags.

## Features

- Create and manage reusable content topics
- Generate original technical or professional LinkedIn posts from active topics
- Research topics through OpenAI web search
- Select a fresh post angle from three candidates
- Review generated posts against accuracy, depth, clarity, relevance, and originality criteria
- Revise posts with reviewer feedback for up to two rounds
- Save generated posts as drafts and approve or reject them
- Run the complete agent workflow in one request and persist its execution history
- Track generation status, research sources, review results, revisions, and failures
- Produce structured JSON output with Zod validation
- Configure the OpenAI model through environment variables
- Return consistent validation and server error responses
- Persist topics, posts, and generation runs in PostgreSQL with Prisma
- Queue content generation with BullMQ and Redis
- Process queued jobs in a separate worker
- Schedule one daily content job per active topic at 09:00 Asia/Kolkata
- Synchronize schedules when topics become inactive or are deleted
- Track asynchronous job state, results, and BullMQ schedules through the API
- Record whether each generation run was triggered manually or by a schedule
- Prevent duplicate scheduled generation for the same topic and IST date
- Expose job IDs, trigger metadata, and scheduled dates in generation run history
- Reserve generation attempts in PostgreSQL for concurrent workers
- Retry failed scheduled runs without creating a duplicate run or post
- Track generation attempt count and last attempt time
- Reuse completed scheduled runs when duplicate or replayed jobs arrive
- Provide a health endpoint for service checks

## Tech Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **API:** Express 5
- **AI SDK:** OpenAI Node SDK
- **Validation:** Zod
- **Database access:** Prisma ORM
- **Job queue:** BullMQ
- **Queue storage:** Redis 7
- **Development:** `tsx`
- **Database service:** PostgreSQL 17 via Docker Compose
- **Redis service:** Redis 7 via Docker Compose

## Repository Structure

```text
ai-content-agent/
|-- apps/
|   `-- api/
|           |-- prisma/
|           |   |-- migrations/
|           |   `-- schema.prisma
|           |-- src/
|           |   |-- config/
|           |   |   |-- openai.ts
|           |   |   |-- prisma.ts
|           |   |   `-- redis.ts
|           |   |-- jobs/
|           |   |   |-- content.queue.ts
|           |   |   |-- content.worker.ts
|           |   |   |-- content.scheduler.ts
|           |   |   |-- content-job.routes.ts
|           |   |   `-- job-date.ts
|           |   |-- scripts/
|           |   |   |-- test-failed-retry.ts
|           |   |   |-- test-completed-reuse.ts
|           |   |   `-- test-concurrent-reservation.ts
|           |   |-- modules/
|           |   |   |-- posts/
|           |   |   |   |-- post.routes.ts
|           |   |   |   |-- post.schema.ts
|           |   |   |   `-- post.service.ts
|           |   |   |-- agents/
|           |   |   |   |-- agent.routes.ts
|           |   |   |   |-- content-agent.ts
|           |   |   |   |-- agent-execution.types.ts
|           |   |   |   |-- research.service.ts
|           |   |   |   |-- selection.service.ts
|           |   |   |   |-- selection.schema.ts
|           |   |   |   |-- revision.service.ts
|           |   |   |   |-- review.service.ts
|           |   |   |   |-- review.schema.ts
|           |   |   |   `-- review-policy.ts
|           |   |   `-- topics/
|           |   |       |-- topic.routes.ts
|           |   |       `-- topic.schema.ts
|           |   |-- app.ts
|           |   |-- scheduler.ts
|           |   |-- worker.ts
|           |   `-- server.ts
|           |-- .env
|           |-- .gitignore
|           |-- package.json
|           |-- package-lock.json
|           |-- prisma.config.ts
|           `-- tsconfig.json
|-- docker-compose.yml
|-- package.json
`-- package-lock.json
```

## How It Works

1. A client creates a topic with its audience and optional writing tone.
2. The direct generation workflow checks that the topic exists and is active, loads recent post angles to reduce repetition, sends the topic details to OpenAI, and validates the response with Zod.
3. The reviewed agent workflow researches the topic, generates a concise research summary, and evaluates three candidate angles before selecting one.
4. The writer creates a structured LinkedIn post, then the reviewer scores its accuracy, technical depth, clarity, relevance, and originality.
5. If the review policy fails, the writer revises the post using the issues and suggestions. The workflow allows up to two revisions.
6. The orchestrated `/api/agents/run` workflow persists the run, generated draft post, research summary and sources, review result, and revision count in one database transaction.
7. The API returns the generated post and run metadata. Failed runs are marked `FAILED` and retain an error message for later inspection.
8. The existing post generation endpoint saves a post with `DRAFT` status, which a client can then list, approve, or reject.
9. A client can enqueue generation asynchronously through `/api/content-jobs`; a BullMQ worker processes one topic at a time and returns the run and draft post IDs.
10. The scheduler registers or updates a `0 9 * * *` (`09:00`) schedule for every active topic in the `Asia/Kolkata` timezone and removes schedules that are no longer active.
11. Scheduled BullMQ jobs are converted to an `Asia/Kolkata` date and stored with a topic/date idempotency key.
12. A completed scheduled run is reused when a duplicate is detected; failed or in-progress duplicates are not allowed to create a second post for the same topic on the same IST date.
13. PostgreSQL atomically reserves scheduled generation. Concurrent workers can only have one `EXECUTE` owner; all other attempts receive `IN_PROGRESS`.
14. A scheduled run in `FAILED` state can reclaim the same run with an incremented `attemptCount`. Completed runs are reused without calling OpenAI again.
15. Completion and failure updates are version-checked with `attemptCount`, preventing an old worker attempt from overwriting a newer reservation.

## Prerequisites

- Node.js 20 or newer
- npm
- Docker Desktop or Docker Engine with Docker Compose
- An OpenAI API key

## Environment Variables

The API and Prisma load environment variables from `apps/api/.env`. Configure:

| Variable | Required | Default | Description |
|---|---:|---|---|
| `PORT` | No | `3000` | HTTP port used by the Express server |
| `OPENAI_API_KEY` | Yes | None | OpenAI API credential |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | OpenAI model used for post generation |
| `DATABASE_URL` | Yes | None | PostgreSQL connection string |
| `REDIS_HOST` | No | `127.0.0.1` | Redis host used by the API, worker, and scheduler |
| `REDIS_PORT` | No | `6379` | Redis port used by BullMQ |

Create or update `apps/api/.env`:

```dotenv
PORT=3000
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4o-mini
DATABASE_URL=postgresql://aiagent:localdevpassword@localhost:5433/ai_content_agent?schema=public
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

The database URL above is for the local Docker Compose database only. Keep real credentials in `.env`, which is ignored by Git. Never commit API keys or production database credentials.

## Installation

From the repository root:

```powershell
npm install
cd apps/api
npm install
```

## Running Locally

Start PostgreSQL and Redis:

```powershell
docker compose up -d
```

Start the API from `apps/api`:

```powershell
cd apps/api
npm run dev
```

The server runs at `http://localhost:3000` by default.

Start the BullMQ worker in a second terminal:

```powershell
cd apps/api
npm run worker:dev
```

The worker processes `generate-content` jobs one at a time, with concurrency set to `1`. It logs job activation, stalls, completions, and failures. Scheduled repeat jobs are classified as `SCHEDULED`; manually queued jobs are classified as `MANUAL`. Register or resynchronize the topic schedules in a third terminal:

```powershell
cd apps/api
npm run scheduler:register
```

Schedule registration reads active topics from PostgreSQL, adds or updates a daily schedule for each topic, and removes schedules for inactive or deleted topics.

## Docker Services

The included Compose file starts PostgreSQL 17 and Redis 7:

```powershell
docker compose up -d
```

Database settings:

| Setting | Value |
|---|---|
| Container | `ai-content-postgres` |
| Host port | `5433` |
| Database | `ai_content_agent` |
| User | `aiagent` |
| Password | `localdevpassword` |
| Persisted volume | `postgres_data` |

Stop PostgreSQL and Redis:

```powershell
docker compose down
```

To stop PostgreSQL and Redis and delete both persisted volumes:

```powershell
docker compose down -v
```

The API connects to this database through Prisma. Set `DATABASE_URL` in `apps/api/.env` to match the local connection details.

Redis settings:

| Setting | Value |
|---|---|
| Container | `ai-content-redis` |
| Host address | `127.0.0.1` |
| Host port | `6379` |
| Persistence | Redis AOF persisted in `redis_data` |

Set `REDIS_HOST=127.0.0.1` and `REDIS_PORT=6379` for the local Compose services.

For a non-local deployment, replace the Compose credentials and do not expose PostgreSQL directly to the internet.

### Apply Database Migrations

After starting PostgreSQL and configuring `DATABASE_URL`, run these commands from `apps/api`:

```powershell
npx prisma migrate dev
npx prisma generate
```

The schema and initial migration are in `apps/api/prisma`. Run `npx prisma migrate dev --name <migration-name>` when creating a new development migration after changing the schema.

Generation idempotency uses a unique `GenerationRun.idempotencyKey` value in the format `daily:<topicId>:<YYYY-MM-DD>`. The key is derived from the topic and its date in `Asia/Kolkata`, preventing the scheduled workflow from creating more than one successful post for that topic/date pair.

Scheduled generation also has database-backed attempt tracking. `attemptCount` starts at `1`, increments when a `FAILED` scheduled run is reclaimed, and `lastAttemptAt` records the latest reservation time. Final completion and failure writes include the run ID, `RUNNING` status, and attempt version to prevent stale workers from changing ownership.

## API

### Health Check

```http
GET /health
```

Example:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/health"
```

Response:

```json
{
  "status": "OK",
  "service": "ai-content-agent"
}
```

### Generate a Post

```http
POST /api/posts/generate
Content-Type: application/json
```

Generation uses a topic created through the topics API. Send its UUID:

```json
{
  "topicId": "00000000-0000-4000-8000-000000000000"
}
```

PowerShell example:

```powershell
$body = @{
  topicId = "00000000-0000-4000-8000-000000000000"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3000/api/posts/generate" `
  -ContentType "application/json" `
  -Body $body
```

curl example:

```bash
curl -X POST "http://localhost:3000/api/posts/generate" \
  -H "Content-Type: application/json" \
  -d '{"topicId":"00000000-0000-4000-8000-000000000000"}'
```

The generated post is stored in PostgreSQL with status `DRAFT`. The successful response has HTTP status `201`:

```json
{
  "success": true,
  "data": {
    "id": "post-uuid",
    "topicId": "topic-uuid",
    "title": "A concise post title",
    "angle": "A short summary of the main perspective",
    "content": "The generated LinkedIn post",
    "hashtags": [
      "#SoftwareEngineering",
      "#APIs",
      "#DeveloperExperience"
    ],
    "status": "DRAFT"
  }
}
```

The `data` object also includes database-managed `createdAt` and `updatedAt` timestamps.

### Agent Workflows

The agent API exposes research, angle selection, and reviewed post generation.

#### Research a Topic

```http
POST /api/agents/research
Content-Type: application/json
```

Request body:

```json
{
  "topic": "Reliable API design"
}
```

The endpoint uses OpenAI web search and returns the research summary plus deduplicated URL citations with source titles.

#### Select a Topic Angle

```http
POST /api/agents/select-angle
Content-Type: application/json
```

Request body:

```json
{
  "topicId": "00000000-0000-4000-8000-000000000000"
}
```

This endpoint verifies the topic, researches it, and returns three candidate angles plus the selected angle. It avoids angles from the topic's 20 most recent posts.

#### Generate a Reviewed Post

```http
POST /api/agents/generate-reviewed
Content-Type: application/json
```

Request body:

```json
{
  "topicId": "00000000-0000-4000-8000-000000000000"
}
```

The reviewed workflow:

1. Verifies that the topic exists and is active.
2. Researches the topic and selects an angle.
3. Writes a structured LinkedIn post.
4. Reviews the post for accuracy, technical depth, clarity, relevance, and originality.
5. Rewrites the post with reviewer feedback when necessary, for at most two revisions.

A successful response includes `topic`, `selectedAngle`, `selectionReason`, `post`, `review`, `revisions`, and `reviewPassed`. The returned post is not saved automatically.

#### Run the Complete Agent Workflow

```http
POST /api/agents/run
Content-Type: application/json
```

Request body:

```json
{
  "topicId": "00000000-0000-4000-8000-000000000000"
}
```

This endpoint:

1. Verifies that the topic exists and is active.
2. Creates a `RUNNING` generation run.
3. Researches the topic and extracts web-source citations.
4. Selects an angle and generates and reviews the post.
5. Atomically saves the draft post and marks the run `COMPLETED`, or marks it `FAILED` with an error message.

A successful response has HTTP status `201` and includes the run ID, status, saved draft post, review pass result, revision count, and research sources.

#### List Generation Runs

```http
GET /api/agents/runs
```

Returns the 50 most recent generation runs, newest first. Each run includes the associated topic and post when available, along with status, selected angle, revisions, timestamps, failures, BullMQ `jobId`, `triggerType`, `scheduledDate`, `idempotencyKey`, `attemptCount`, and `lastAttemptAt`. Manual runs have no scheduled-date or idempotency metadata.

### Content Jobs

#### Enqueue a Content Job

```http
POST /api/content-jobs
Content-Type: application/json
```

Request body:

```json
{
  "topicId": "00000000-0000-4000-8000-000000000000"
}
```

The API verifies that the topic exists and is active, then adds a `generate-content` job to BullMQ. A successful response has HTTP status `202`:

```json
{
  "success": true,
  "data": {
    "jobId": "123",
    "topicId": "00000000-0000-4000-8000-000000000000"
  }
}
```

#### Get a Job

```http
GET /api/content-jobs/{jobId}
```

Returns the BullMQ job state and, for completed jobs, the run ID, post ID, and review pass result. Failed jobs include `failedReason`.

#### List Daily Schedules

```http
GET /api/content-jobs/schedules
```

Returns the registered BullMQ schedulers. BullMQ schedule timestamps are also formatted as `nextRunIST` in the `Asia/Kolkata` timezone.

The local scheduler uses a cron pattern of `0 9 * * *`, with attempts limited to one and completed or failed jobs retained up to 100 entries.

### Topics

#### Create a Topic

```http
POST /api/topics
Content-Type: application/json
```

Request body:

```json
{
  "name": "Reliable API design",
  "audience": "Backend engineers",
  "tone": "Practical and approachable"
}
```

`name` and `audience` are required strings (3-200 characters after trimming). `tone` is optional, must be 3-100 characters after trimming when supplied, and defaults to `Professional`.

Success returns HTTP `201` with the created topic in `data`, including its ID, active flag, and timestamps.

#### List Topics

```http
GET /api/topics
```

Returns HTTP `200` with topics ordered newest first:

```json
{
  "success": true,
  "data": []
}
```

### List Posts

```http
GET /api/posts
```

Returns HTTP `200` with posts ordered newest first. Each post includes its topic's `id` and `name`.

### Approve or Reject a Draft

```http
PATCH /api/posts/{id}/approve
PATCH /api/posts/{id}/reject
```

Replace `{id}` with a post UUID. These endpoints only change posts in `DRAFT` state and return HTTP `200` on success. A missing post or a post that is not a draft returns HTTP `409`.

### HTTP Status Codes

| Status | Meaning |
|---:|---|
| `200` | Read or review action succeeded |
| `201` | Topic created, post generated, or agent run completed |
| `202` | Content job accepted for asynchronous processing |
| `400` | Request body or route parameter failed validation |
| `404` | Topic or asynchronous job does not exist |
| `409` | Topic is inactive, or post is missing/not a draft |
| `500` | Database, OpenAI, or internal operation failed |

Validation error example:

```json
{
  "success": false,
  "errors": []
}
```

Server error example:

```json
{
  "success": false,
  "message": "Unable to generate post"
}
```

## Reservation and Recovery Testing

The API includes opt-in TypeScript scripts for validating database-backed generation reservations. Run them from `apps/api` against a configured development database:

```powershell
npx tsx src/scripts/test-completed-reuse.ts
npx tsx src/scripts/test-concurrent-reservation.ts
```

`test-completed-reuse.ts` verifies that replaying the exact context of a completed scheduled run returns the original run and post without incrementing `attemptCount`.

`test-concurrent-reservation.ts` uses a unique synthetic idempotency key and verifies that simultaneous reservations produce one `EXECUTE`, one `IN_PROGRESS`, one generation run, and `attemptCount = 1`.

`test-failed-retry.ts` targets a specific existing `FAILED` scheduled run and is not safe to rerun after that run becomes `COMPLETED`:

```powershell
npx tsx src/scripts/test-failed-retry.ts
```

These scripts make real database calls and can make real OpenAI calls through the retry workflow. Use a development database and do not use them against production data.

Current prototype limitations:

- BullMQ remains configured with `attempts: 1`; automatic queue retries are not enabled.
- Abandoned `RUNNING` records are not automatically reclaimed.
- Concurrent reservation tests do not yet prove stale-worker or Redis-lock-loss recovery.
- There is no heartbeat or lease-based takeover for crashed workers.

## npm Scripts

Run these from `apps/api`:

| Command | Description |
|---|---|
| `npm run dev` | Start the API in watch mode with `tsx` |
| `npm run build` | Compile the TypeScript project |
| `npm start` | Run compiled output from `dist/server.js` |
| `npm run worker:dev` | Start the BullMQ content worker in watch mode |
| `npm run worker:start` | Run the compiled BullMQ content worker |
| `npm run scheduler:register` | Synchronize daily topic schedules once |
| `npm run scheduler:start` | Run the compiled scheduler synchronizer |
| `npx prisma migrate dev` | Apply pending development migrations |
| `npx prisma generate` | Generate the Prisma client |

Build and run:

```powershell
cd apps/api
npm run build
npm start
```

## Development

- Keep request schemas in `post.schema.ts`.
- Keep BullMQ queue and job result types in `jobs/content.queue.ts`.
- Keep asynchronous post-generation work in `jobs/content.worker.ts`.
- Keep topic schedule synchronization in `jobs/content.scheduler.ts`.
- Keep IST date formatting in `jobs/job-date.ts`.
- Keep manual/scheduled execution context types in `agent-execution.types.ts`.
- Keep database reservation and retry decisions in `generation-reservation.service.ts`.
- Keep local reservation/retry verification scripts in `src/scripts/`.
- Keep scheduler and worker entry points in `scheduler.ts` and `worker.ts`.
- Keep Redis connection settings in `config/redis.ts`.
- Keep HTTP job enqueue/status/schedule routes in `jobs/content-job.routes.ts`.
- Keep OpenAI generation and post persistence in `post.service.ts`.
- Keep Express routes and HTTP error mapping in `post.routes.ts`.
- Keep topic creation validation in `topic.schema.ts` and topic routes in `topic.routes.ts`.
- Keep database models and migrations under `prisma/`.
- Keep provider and database clients in `config/openai.ts` and `config/prisma.ts`.
- Keep topic research, angle selection, writing, review, and revision services under `modules/agents/`.
- Keep agent routes in `agent.routes.ts`; return structured Zod-validated data and HTTP-mapped errors.
- Keep the end-to-end persisted agent orchestration in `content-agent.ts`.
- Keep generation run status, research, review, revision, source, job, trigger, scheduled-date, and idempotency data in `GenerationRun`; keep the optional run link in `Post`.
- Keep review pass criteria in `review-policy.ts`; allow no more than two revisions in `revision.service.ts`.
- Use the existing Zod + OpenAI structured-output pattern when adding generated content types.
- Apply a Prisma migration when changing the database schema.
- Restart or rerun the API after changing environment variables.

## Security

- Never commit API keys or credentials.
- Restrict your OpenAI key and set an appropriate usage limit.
- Change the default PostgreSQL password outside local development.
- Add authentication and authorization before exposing the API publicly.
- Consider rate limiting and request quotas when deploying.
- Validate and sanitize generated or user-provided content before using it outside the API.

## Troubleshooting

### `OPENAI_API_KEY` is missing

Confirm that `apps/api/.env` exists and contains a valid key. Restart `npm run dev` after editing the file.

### The API is unavailable

Confirm the port in `apps/api/.env` and that no other process is using it:

```powershell
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
```

### PostgreSQL will not start

Check Docker status and logs:

```powershell
docker compose ps
docker compose logs postgres
```

### Redis or queued jobs will not start

Confirm Redis is running and listening on the configured host and port:

```powershell
docker compose ps redis
docker compose logs redis
Test-NetConnection -ComputerName 127.0.0.1 -Port 6379
```

Then verify `REDIS_HOST` and `REDIS_PORT` in `apps/api/.env`. Start the worker from `apps/api` with `npm run worker:dev`, and register schedules with `npm run scheduler:register` after topics have been created or updated.

### Prisma cannot connect to PostgreSQL

Confirm the database container is running, `DATABASE_URL` uses host port `5433`, and migrations have been applied from `apps/api` with `npx prisma migrate dev`.

### OpenAI returns a generation error

Check that the API key is valid, the selected model is available to the account, and the account has sufficient usage credit.
