# Content generation workflow

```mermaid
flowchart TD
  Start[Topic ID] --> Validate{Active topic?}
  Validate -- No --> Reject[Return 404 or 409]
  Validate -- Yes --> Reserve[Create GenerationRun / reserve key]
  Reserve --> Research[Web research]
  Research --> Select[Select angle using history]
  Select --> Write[Write draft]
  Write --> Review[AI review]
  Review --> Pass{Review policy passed?}
  Pass -- No, revisions remain --> Revise[Revise with feedback]
  Revise --> Review
  Pass -- Yes or revision cap --> Save[Transaction: save Post DRAFT + complete run]
  Save --> Done[Return run and post IDs]
  Research -. error .-> Failed[Mark run FAILED]
  Select -. error .-> Failed
  Write -. error .-> Failed
```

AI approval is advisory. Even if review passes, the saved post remains DRAFT for human approval. Failed review after the revision cap can still produce a DRAFT flagged `reviewPassed=false`. The research summary and citations are not independent proof of factual accuracy.
