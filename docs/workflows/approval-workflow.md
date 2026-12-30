# Approval workflow

```mermaid
stateDiagram-v2
  [*] --> DRAFT: Generated post saved
  DRAFT --> APPROVED: PATCH approve
  DRAFT --> REJECTED: PATCH reject
```

- `reviewPassed` is an AI quality signal, **not** human approval.
- Conditional updates allow only DRAFT to transition to APPROVED or REJECTED.
- Automatic LinkedIn publishing is not implemented.
- A future UI should display sources, review scores, and final text before approval.
