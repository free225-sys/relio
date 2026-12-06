# RELIO — RLS & Database Integrity Test Plan
**Status:** Required before Lot 1 GO on Supabase DEV

Use at least User A, User B, and anonymous context.

Executable suite: `supabase/tests/integrity_rls.sql`; setup and execution gates:
`supabase/tests/README.md`. **The full psql runtime suite remains PENDING.**
Issue #3 completed APPLY-001 on disposable DEV and retained a successful
SQL-only connector diagnostic; neither replaces the required psql final PASS
and exit code. See `docs/evidence/issue-3/README.md` for actual partial results.
Static parsing is not evidence of RLS, Auth, grants, or transaction behavior.

## Isolation
- **RLS-001:** A cannot select B's account.
- **RLS-002:** A cannot select/update B's transaction.
- **RLS-003:** A cannot insert an expense referencing B's source account.
- **RLS-004:** A cannot insert income/transfer targeting B's account.
- **RLS-005:** A cannot create a contribution referencing B's goal.
- **RLS-006:** A may read system categories but cannot insert/update a system category.
- **RLS-007:** anonymous context cannot read user-owned domain rows.

## Tombstones
- **DEL-001:** authenticated hard DELETE on own transaction is denied.
- **DEL-002:** soft delete with `deleted_at` and revision increment succeeds.
- **DEL-003:** a soft-deleted monthly budget can be recreated for the same user/category/month.

## Revision
- **REV-001:** revision 1 → 2 succeeds.
- **REV-002:** revision 1 → 3 fails.
- **REV-003:** stale retry at already-used target revision fails.
- **REV-004:** soft delete without revision increment fails.
- **REV-005:** revision conflict returns exactly `23514` with the stable `RELIO revision conflict` prefix, never `40001` or a message-format error.
- **REV-006:** INSERT with revision 5 fails on all seven syncable domain tables; normal revision-1 inserts succeed.

## Financial shape
- **FIN-001:** expense requires source/no destination/expense category.
- **FIN-002:** income requires destination/no source/income category.
- **FIN-003:** transfer requires source+destination, distinct IDs, no category.
- **FIN-004:** XOF → XOF transfer succeeds.
- **FIN-005:** cross-currency transfer fails in RELIO 1.0.
- **FIN-006:** expense using an income category fails.

## Balances
- **BAL-001:** opening 100,000 + expense 12,500 = 87,500.
- **BAL-002:** opening 100,000 + income 20,000 = 120,000.
- **BAL-003:** Wave→Cash transfer conserves total active wealth and has 0 income/expense impact.
- **BAL-004:** archived account remains in `account_balances` but not `active_account_balances`.
- **BAL-005:** populated `account_balances` and `active_account_balances` both report `pg_typeof(balance_minor) = 'bigint'::regtype`.

## Auth/profile
- **AUTH-001:** creating an Auth user creates exactly one profile.
- **AUTH-002:** valid `full_name` metadata is copied when present.

## Opening balance
- **ACC-001:** opening balance may change before any movement, with revision increment.
- **ACC-002:** opening balance and currency freeze after any financial history, including tombstoned movements; test live and tombstone-only history separately (currency also covered by ACC-003).
- **ACC-004:** account NULL-to-non-NULL `deleted_at` fails while any live transaction references it as source or destination. Archiving succeeds. Deletion succeeds after all movements are tombstoned, but transaction restoration must not revive references to deleted accounts. Also verify concurrent transaction creation versus account deletion in DEV before GO.

## Notifications
- **NOTIF-001:** user selects own notifications.
- **NOTIF-002:** mobile user cannot insert fake notification.
- **NOTIF-003:** user can update `read_at`.
- **NOTIF-004:** column grants deny protected updates. With temporarily broadened UPDATE grants inside a rolled-back test, the trigger still rejects changes to `id`, `user_id`, `kind`, `title`, `body`, and `created_at`, including mixed `read_at`/protected-field changes. `read_at` alone succeeds; original grants are restored.

## Accepted RV-001 integrity cases
- **SAV-001:** two live contributions cannot share a non-null linked transaction, even across goals. Tombstone reuse and multiple NULL links succeed; duplicate restoration/relocation fails. Contributions do not change account wealth.
- **RPC-001:** `PUBLIC`, `anon`, and `authenticated` have no EXECUTE privilege on any RELIO helper/trigger function. Direct category-helper calls fail under both mobile roles, while valid trigger-driven writes still succeed under authenticated RLS.
- **ARCH-001:** archived accounts reject new and relocated transaction source/destination, recurring account, and savings goal links.
- **ARCH-002:** archived categories reject new and relocated transaction, budget, and recurring links.
- **ARCH-003:** unchanged historical links still permit ordinary edits and tombstones after account/category archival.
- **APPLY-001:** after the final Dev Lead apply approval, the approved migration role successfully applies `0001`, including creation of the enabled `on_auth_user_created` trigger on `auth.users`. Retain the real apply log and verify the trigger catalog entry plus AUTH-001/002. **Issue #3: apply/trigger verification PASS on `wppxliwjbrnrougrdmos`; full psql/Auth HTTP evidence remains pending.** No migration was applied during Issue #2.

## GO criterion
Any cross-user ownership leakage is an immediate NO-GO.

## Identity/history guards
- **ID-001:** changing a syncable domain row `id` fails.
- **ID-002:** changing a syncable domain row `user_id` fails.
- **ID-003:** changing `created_at` on a syncable domain row fails.
- **ACC-003:** account currency cannot change after any financial history exists.
- **HIST-001:** an existing transaction can still be soft-deleted after its category is later soft-deleted, because unchanged historical links are not revalidated as new links.
