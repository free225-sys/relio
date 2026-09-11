# RELIO — RLS & Database Integrity Test Plan
**Status:** Required before Lot 1 GO on Supabase DEV

Use at least User A, User B, and anonymous context.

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

## Auth/profile
- **AUTH-001:** creating an Auth user creates exactly one profile.
- **AUTH-002:** valid `full_name` metadata is copied when present.

## Opening balance
- **ACC-001:** opening balance may change before any movement, with revision increment.
- **ACC-002:** it cannot change after a live movement exists.

## Notifications
- **NOTIF-001:** user selects own notifications.
- **NOTIF-002:** mobile user cannot insert fake notification.
- **NOTIF-003:** user can update `read_at`.
- **NOTIF-004:** user cannot update `title`, `body`, `kind`, or `user_id`.

## GO criterion
Any cross-user ownership leakage is an immediate NO-GO.

## Identity/history guards
- **ID-001:** changing a syncable domain row `id` fails.
- **ID-002:** changing a syncable domain row `user_id` fails.
- **ID-003:** changing `created_at` on a syncable domain row fails.
- **ACC-003:** account currency cannot change after any financial history exists.
- **HIST-001:** an existing transaction can still be soft-deleted after its category is later soft-deleted, because unchanged historical links are not revalidated as new links.
