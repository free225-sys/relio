# GROK REVIEW REQUEST — RELIO-RV-001

**Scope:** Lot 0.1 pre-apply integrity patch  
**Mode:** Review only  
**Migration status:** `0001_initial_schema.sql` has not been applied yet

## Dev Lead decisions
1. Narrow Lot 0 is approved.
2. Full offline expense/reconnect synchronization is not a Lot 0 gate.
3. Hard DELETE from authenticated mobile clients is prohibited for synchronized domain data.
4. Codex remains implementation owner.
5. Grok reviews architecture, ledger, PostgreSQL, RLS, and synchronization.
6. Only one agent may edit an unapplied migration at a time.

## Review files
- `supabase/migrations/0001_initial_schema.sql`
- `docs/SYNC_QUEUE_CONTRACT.md`
- `docs/SECURE_STORAGE_STRATEGY.md`
- `docs/RLS_TEST_PLAN.md`
- `docs/LOT0_ACCEPTANCE_CHECKLIST.md`
- `docs/RELIO_TECHNICAL_FOUNDATION.md`
- `docs/PROJECT_LOG.md`

## Focus
Check PostgreSQL correctness, cross-user ownership, RLS/FK interactions, tombstones, revision enforcement, category-kind integrity, transfer currency integrity, balance views, signup profile trigger, notification privileges, queue idempotence/retry assumptions, and secure storage/logout policy.

Do not build Expo or change the approved stack.

## Required response
### BLOCKER
### HIGH
### MEDIUM
### LOW
### ACCEPTED DECISIONS
### TESTS TO ADD OR CHANGE
### VERDICT

Choose exactly one verdict:
- `GO — safe to apply 0001 on Supabase DEV`
- `GO WITH CHANGES — patch specific items first`
- `NO-GO — fundamental defect remains`

For BLOCKER/HIGH items, cite the exact file and SQL/function/policy.
