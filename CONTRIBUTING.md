# Contributing

Thanks for contributing to AI Content Agent.

## Before you start
1. Read [README](README.md), [architecture](docs/architecture/overview.md), and [local setup](docs/development/local-setup.md).
2. Check [roadmap](docs/roadmap.md) and open issues to avoid duplicate work.
3. Never commit `.env`, API keys, passwords, or customer data.

## Workflow
1. Create a focused branch, e.g. `feat/job-recovery` or `docs/update-api`.
2. Describe the behavior change and relevant requirement ID in your issue or PR.
3. Implement with tests. Run `npm run build` from `apps/api` and follow [testing](docs/development/testing.md).
4. Update API/architecture/workflow documentation when behavior changes.
5. Update `CHANGELOG.md` under **Unreleased**; create an ADR for important decisions.
6. Open a PR describing motivation, implementation, tests, migrations and risks.

## Coding conventions
- TypeScript strict mode, runtime validation with Zod at HTTP boundaries.
- Separate HTTP routes, orchestration, external integrations and persistence.
- Keep DB transactions short; do not hold them open across LLM calls.
- Keep manual approval distinct from AI review results.
- Treat retrieved web content as untrusted input.
- Ensure scheduled side effects are idempotent; never assume BullMQ exactly-once processing.

## PR checklist
- [ ] Build passes
- [ ] Tests and manual verification documented
- [ ] No secrets or generated `node_modules`/`dist` files
- [ ] Database migration reviewed (if any)
- [ ] Docs and changelog updated
- [ ] Backward compatibility and security considered
