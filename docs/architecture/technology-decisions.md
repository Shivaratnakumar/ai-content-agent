# Technology decisions summary

| Choice | Reason | Tradeoff |
|---|---|---|
| Node.js + TypeScript + Express | Existing backend experience and modular API | Manual orchestration and conventions |
| PostgreSQL + Prisma | Relational persistence, migrations and unique constraints | Generated client synchronization on Windows |
| Redis + BullMQ | Durable queue state, separate worker and scheduling | Redis operations and at-least-once execution |
| Custom agent orchestration | Transparent, teachable multi-stage workflow | More responsibility for retries and observability |
| OpenAI Responses API | Structured model outputs and web research | Cost, latency and external dependency |
| Human approval | Prevents unattended publication of weak content | Manual workflow required |

See the individual ADRs for rationale and consequences.
