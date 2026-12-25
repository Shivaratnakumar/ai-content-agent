# AI Content Agent

AI Content Agent is a TypeScript/Express API that generates structured LinkedIn-style posts with the OpenAI Responses API. It accepts a topic and optional target audience, then returns a title, angle, post content, and relevant hashtags.

## Features

- Generate original technical or professional LinkedIn posts
- Produce structured JSON output with Zod validation
- Configure the OpenAI model through environment variables
- Return consistent validation and server error responses
- Include a PostgreSQL 17 service for future persistence or application data
- Provide a health endpoint for service checks

## Tech Stack

- **Runtime:** Node.js
- **Language:** TypeScript
- **API:** Express 5
- **AI SDK:** OpenAI Node SDK
- **Validation:** Zod
- **Development:** `tsx`
- **Database service:** PostgreSQL 17 via Docker Compose

## Repository Structure

```text
ai-content-agent/
|-- apps/
|   `-- api/
|       |-- src/
|       |   |-- config/
|       |   |   `-- openai.ts
|       |   |-- modules/
|       |   |   `-- posts/
|       |   |       |-- post.routes.ts
|       |   |       |-- post.schema.ts
|       |   |       `-- post.service.ts
|       |   |-- app.ts
|       |   `-- server.ts
|       |-- .env
|       |-- package.json
|       `-- package-lock.json
|-- docker-compose.yml
|-- package.json
`-- package-lock.json
```

## How It Works

1. A client sends a topic and optional audience to `POST /api/posts/generate`.
2. Express parses JSON with a 16 KB request-size limit.
3. Zod validates the request.
4. The API sends a system prompt and the supplied topic/audience to OpenAI.
5. The OpenAI response is parsed into the generated post schema.
6. The API returns the structured post as JSON.

## Prerequisites

- Node.js 20 or newer
- npm
- Docker Desktop or Docker Engine with Docker Compose
- An OpenAI API key

## Environment Variables

The API loads environment variables from `apps/api/.env` and supports the following values:

| Variable | Required | Default | Description |
|---|---:|---|---|
| `PORT` | No | `3000` | HTTP port used by the Express server |
| `OPENAI_API_KEY` | Yes | None | OpenAI API credential |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | OpenAI model used for post generation |

Create or update `apps/api/.env`:

```dotenv
PORT=3000
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4o-mini
```

Do not commit real API keys. Keep `.env` files out of version control and rotate any key that has been exposed.

## Installation

From the repository root:

```powershell
npm install
cd apps/api
npm install
```

## Running Locally

Start the API from `apps/api`:

```powershell
cd apps/api
npm run dev
```

The server runs at `http://localhost:3000` by default.

## Docker Services

The included Compose file starts PostgreSQL 17:

```powershell
docker compose up -d
```

Database settings:

| Setting | Value |
|---|---|
| Container | `ai-content-postgres` |
| Host port | `5432` |
| Database | `ai_content_agent` |
| User | `aiagent` |
| Password | `localdevpassword` |
| Persisted volume | `postgres_data` |

Stop the service:

```powershell
docker compose down
```

To stop PostgreSQL and delete its persisted data:

```powershell
docker compose down -v
```

PostgreSQL is currently infrastructure for future application persistence. The API source does not yet connect to it.

For a non-local deployment, replace the Compose credentials and do not expose PostgreSQL directly to the internet.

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

Request body:

| Field | Type | Required | Constraints |
|---|---|---:|---|
| `topic` | string | Yes | 3-200 characters after trimming |
| `audience` | string | No | Maximum 200 characters after trimming |

Default audience:

```text
Software engineers and tech leads
```

PowerShell example:

```powershell
$body = @{
  topic = "Why effective API error handling improves developer experience"
  audience = "Backend engineers"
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
  -d '{"topic":"Why effective API error handling improves developer experience","audience":"Backend engineers"}'
```

Success response:

```json
{
  "success": true,
  "data": {
    "title": "A concise post title",
    "angle": "A short summary of the main perspective",
    "content": "The generated LinkedIn post",
    "hashtags": [
      "#SoftwareEngineering",
      "#APIs",
      "#DeveloperExperience"
    ]
  }
}
```

### HTTP Status Codes

| Status | Meaning |
|---:|---|
| `200` | Post generated successfully |
| `400` | Request body failed Zod validation |
| `500` | OpenAI or internal post-generation failure |

Validation error example:

```json
{
  "success": false,
  "message": "Invalid request",
  "errors": []
}
```

Server error example:

```json
{
  "success": false,
  "message": "Post generation failed"
}
```

## npm Scripts

Run these from `apps/api`:

| Command | Description |
|---|---|
| `npm run dev` | Start the API in watch mode with `tsx` |
| `npm run build` | Compile the TypeScript project |
| `npm start` | Run compiled output from `dist/server.js` |

Build and run:

```powershell
cd apps/api
npm run build
npm start
```

## Development

- Keep request schemas in `post.schema.ts`.
- Keep OpenAI interactions in `post.service.ts`.
- Keep Express routes and HTTP error mapping in `post.routes.ts`.
- Keep provider configuration in `config/openai.ts`.
- Use the existing Zod + OpenAI structured-output pattern when adding generated content types.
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

### OpenAI returns a generation error

Check that the API key is valid, the selected model is available to the account, and the account has sufficient usage credit.
