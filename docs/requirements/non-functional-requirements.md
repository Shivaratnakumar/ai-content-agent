# Non-functional requirements

These are engineering targets, **not claims that the current prototype satisfies them**.

| ID | Area | Requirement |
|---|---|---|
| NFR-001 | Security | Authenticate API users before deployment; never log secrets. |
| NFR-002 | Reliability | Prevent duplicate daily posts despite retries or stalled workers. |
| NFR-003 | Observability | Correlate queue job, run, topic, stage, and post; log failures by dependency. |
| NFR-004 | Cost | Track model usage and enforce per-topic/day limits. |
| NFR-005 | Content safety | Require human approval; label unverifiable claims and preserve sources. |
| NFR-006 | Performance | Keep HTTP enqueue requests short; execute AI work in worker processes. |
| NFR-007 | Maintainability | Strict TypeScript, validation, migrations, documented decisions, tests. |
| NFR-008 | Recovery | Detect stale RUNNING jobs and retry transient failures safely. |
| NFR-009 | Data | Back up PostgreSQL and avoid committing credentials or real user content. |
