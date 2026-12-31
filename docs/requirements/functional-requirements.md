# Functional requirements

Statuses: **Verified** = observed working; **Implemented** = code added but not fully verified; **Planned** = not built.

| ID | Requirement | Status |
|---|---|---|
| FR-001 | Create and list topic configurations | Verified |
| FR-002 | Research a configured topic | Verified |
| FR-003 | Select angles considering history | Verified |
| FR-004 | Generate structured LinkedIn draft | Verified |
| FR-005 | Review and revise generated draft | Verified |
| FR-006 | Persist posts and generation runs | Verified |
| FR-007 | Manually approve or reject drafts | Verified |
| FR-008 | Enqueue manual generation and poll job status | Verified |
| FR-009 | Register daily schedules at 09:00 IST | Implemented; execution observed |
| FR-010 | Prevent duplicate completed daily generation | Verified by completed-run reuse test |
| FR-011 | Track BullMQ job ID, trigger type and scheduled date | Implemented |
| FR-012 | Retry a known FAILED scheduled generation without another run | Verified by explicit test |
| FR-013 | Prevent concurrent reservation of same daily key | Verified by reservation-only test |
| FR-014 | Automatically retry transient BullMQ failures | Planned |
| FR-015 | Recover abandoned RUNNING generations safely | Planned |
| FR-016 | Angular approval dashboard | Planned |
| FR-017 | Automatically publish approved posts | Planned |

## Primary user journey
Configure topic -> research -> select angle -> draft -> AI review/revision -> persist draft -> human approve/reject. Scheduling automates generation, **not publishing**.

## Acceptance criteria for next milestone
- Two attempts with the same topic/day key create at most one post.
- A completed duplicate returns the original post and run ID.
- Failed or stale runs have a documented recovery path without concurrent writers.
- Job-to-run correlation and scheduled-vs-actual timing are visible.


## Critical distinction
Application-level retry of an explicitly FAILED run has been verified. Automatic queue retries, stale-run takeover and exactly-once end-to-end processing have **not** been verified.