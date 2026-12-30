# System architecture

```mermaid
flowchart LR
  User[Postman / future Angular UI] --> API[Express API]
  API --> DB[(PostgreSQL)]
  API --> Q[BullMQ Queue]
  Scheduler[Scheduler registration] --> Q
  Q <--> Redis[(Redis)]
  Worker[Background Worker] --> Q
  Worker --> Agent[Agent Orchestrator]
  Agent --> Research[Research and web search]
  Agent --> Select[Angle selection]
  Agent --> Writer[Writer and reviewer]
  Research --> OpenAI[OpenAI API]
  Select --> OpenAI
  Writer --> OpenAI
  Agent --> DB
```

The scheduler creates recurring definitions in Redis; workers process due jobs. Manual synchronous agent endpoints still exist for testing. The Angular UI and publishing integration are planned, not deployed.
