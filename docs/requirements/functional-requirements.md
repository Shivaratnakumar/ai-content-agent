# Functional requirements

Statuses: **Verified** = observed working; **Implemented** = code added but not fully verified; **Planned** = not built.

| ID | Requirement | Status |
|---|---|---|
| FR-001 | Create and list topic configurations | Verified |
| FR-002 | Research a configured topic using web search | Verified |
| FR-003 | Select one angle considering previous posts | Verified |
| FR-004 | Generate structured LinkedIn draft | Verified |
| FR-005 | Review and revise up to two times | Verified |
| FR-006 | Persist posts and generation history | Verified |
| FR-007 | Approve/reject drafts via API | Verified |
| FR-008 | Enqueue manual generation and poll job status | Verified |
| FR-009 | Register recurring 09:00 IST schedules | Implemented; scheduled execution observed |
| FR-010 | Prevent duplicate successful scheduled generation per topic/day | Implemented; full test pending |
| FR-011 | Track BullMQ job ID, trigger type and scheduled date | Implemented; full test pending |
| FR-012 | Recover stale/failed scheduled runs safely | Planned |
| FR-013 | Angular approval dashboard | Planned |
| FR-014 | Publish approved posts through LinkedIn integration | Planned |
| FR-015 | Configure per-topic schedules through UI | Planned |

## Primary user journey
Configure topic -> research -> select angle -> draft -> AI review/revision -> persist draft -> human approve/reject. Scheduling automates generation, **not publishing**.

## Acceptance criteria for next milestone
- Two attempts with the same topic/day key create at most one post.
- A completed duplicate returns the original post and run ID.
- Failed or stale runs have a documented recovery path without concurrent writers.
- Job-to-run correlation and scheduled-vs-actual timing are visible.
