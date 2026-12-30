# API reference (prototype)

Base URL: `http://localhost:3000`. Routes are unauthenticated in the current prototype. **Do not expose publicly.**

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/api/topics` | Create topic |
| GET | `/api/topics` | List topics |
| POST | `/api/posts/generate` | Generate and save post for topicId |
| GET | `/api/posts` | List posts |
| PATCH | `/api/posts/:id/approve` | Approve DRAFT |
| PATCH | `/api/posts/:id/reject` | Reject DRAFT |
| POST | `/api/agents/research` | Research topic string |
| POST | `/api/agents/select-angle` | Research and select angle |
| POST | `/api/agents/generate-reviewed` | Generate/review without saving |
| POST | `/api/agents/run` | Execute full agent synchronously |
| GET | `/api/agents/runs` | Latest execution history |
| POST | `/api/content-jobs` | Enqueue asynchronous generation |
| GET | `/api/content-jobs/schedules` | Inspect recurring schedules |
| GET | `/api/content-jobs/:jobId` | Poll job status |

## Request examples
Create topic:
```json
{"name":"Forward Deployed Engineer","audience":"Senior software engineers","tone":"Professional and practical"}
```
Enqueue job:
```json
{"topicId":"UUID_FROM_GET_TOPICS"}
```
Research:
```json
{"topic":"Forward Deployed Engineer"}
```

## Response conventions
Responses generally contain `success` and `data` or an error `message`. Enqueue returns HTTP 202 with `jobId`. Job status can be waiting, active, completed, failed or delayed. A completed job's `result` contains `runId`, `postId`, and `reviewPassed`.

This is a hand-maintained reference. Verify request/response details against the route implementations when changing code. OpenAPI generation is planned.
