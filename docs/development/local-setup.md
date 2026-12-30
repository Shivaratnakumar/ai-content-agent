# Local development setup (Windows / PowerShell)

## Prerequisites
Node.js and npm, Docker Desktop with virtualization enabled, Git, and optionally pgAdmin. The repository currently uses PostgreSQL in Docker on **host port 5433** and Redis on **6379**; confirm actual compose configuration.

## Steps
1. Clone the repository and open `apps/api`.
2. Copy `.env.example` to `.env` and supply real values. Never commit `.env`.
3. Start services from repository root: `docker compose up -d`.
4. Check `docker compose ps` and `docker exec ai-content-redis redis-cli ping` (expect `PONG`).
5. From `apps/api`, run `npm install`, `npx prisma migrate dev`, `npx prisma generate`, and `npm run build`.
6. Run API: `npm run dev`.
7. In a second terminal run worker: `npm run worker:dev`.
8. Register schedules: `npm run scheduler:register` (only after database and Redis are available).
9. Verify `GET http://localhost:3000/health` and `GET http://localhost:3000/api/topics`.

## Environment variable names
- `PORT=3000`
- `OPENAI_API_KEY=` (secret)
- `OPENAI_MODEL=` (must support configured tools)
- `DATABASE_URL=postgresql://USER:PASSWORD@localhost:5433/ai_content_agent?schema=public`
- `REDIS_HOST=127.0.0.1`
- `REDIS_PORT=6379`

## Safety
Use local-only credentials, avoid publishing Redis ports externally, and do not expose the API without authentication. Do not run `docker compose down -v` unless you intend to delete persistent data.
