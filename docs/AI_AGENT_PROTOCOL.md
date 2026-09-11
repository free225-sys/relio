# RELIO — AI Agent Protocol

This file is mandatory reading for every AI model or human contributor before modifying RELIO.

## Authority
Approved decisions are documented in:
1. `docs/RELIO_TECHNICAL_FOUNDATION.md`
2. current database migrations
3. approved design reference

Do not silently override these decisions.

## Before making changes
Every agent must:
- inspect the relevant existing implementation
- inspect migrations before changing data structures
- identify whether the change affects offline synchronization
- identify whether the change affects financial calculations
- verify whether RLS must be updated

## Financial invariants
Never violate:
- money uses integer storage
- transfers are not income or expenses
- account balances are derived
- recurring templates do not auto-post in MVP
- savings goal contributions are not expenses
- user data is isolated by RLS
- no service-role secret in the mobile client

## Database discipline
- Never edit an already-applied migration.
- Add a new migration.
- RLS must accompany new user-owned tables.
- Every user-owned row must have an explicit ownership model.
- Destructive changes require a migration/rollback note.

## UI discipline
The design prototype is a visual specification.
Do not paste prototype HTML into React Native or redesign approved screens without a product decision.

## Offline discipline
Every new mutation must answer:
- Can this happen offline?
- What is the local representation?
- What is queued?
- How is it retried?
- What is the conflict rule?
- How is deletion synchronized?

## Completion report
After a meaningful change, update the project log with date, scope, files changed, migrations, tests run, known risks, and next action.

## Stop conditions
Stop and request a Dev Lead decision when:
- a financial rule is ambiguous
- a database change would cause data loss
- security would require weakening RLS
- two approved documents conflict
- an external provider/API credential is required

## 9. Multi-agent GitHub coordination

GitHub becomes the technical source of truth once the RELIO repository is initialized.

- Codex is implementation owner.
- Grok reviews architecture, ledger integrity, PostgreSQL, RLS, and synchronization.
- Dev Lead resolves disagreements and approves migrations/architecture changes.
- Never run two agents as concurrent writers on the same migration/file set.
- Review requests live under `docs/reviews/`.
- Accepted review decisions are recorded in `PROJECT_LOG.md`.
