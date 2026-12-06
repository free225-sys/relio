# RELIO SQL integrity/RLS harness

Status: **PENDING full psql runtime gate.** Issue #3 authorized first DEV apply;
the exact reviewed `0001` has now been applied to disposable project
`wppxliwjbrnrougrdmos` and is immutable. Do not reapply it or edit it.
Current evidence and remaining access prerequisites are recorded in
`docs/evidence/issue-3/README.md`. No Expo or Lot 1 work is authorized.

## Static validation (no database)

Use Python 3 with the pinned parser dependency, preferably in a temporary virtual
environment outside the repository:

```sh
python -m pip install -r supabase/tests/requirements-static.txt
python supabase/tests/validate_static.py
git diff --check
```

Alternatively install with `pip --target <temporary-directory>` and pass
`--parser-path <temporary-directory>` to the validator. It parses migration,
seed, SQL harness, PL/pgSQL bodies, and embedded test commands. It also checks
case coverage and the helper privilege surface. It never connects to PostgreSQL
or applies a migration. Parsing cannot verify catalog resolution, runtime grants,
RLS, triggers, locking, or Supabase Auth integration.

## DEV execution — approved first apply already completed for Issue #3

1. The Dev Lead verdict following Grok **RELIO-RV-001B** was obtained:
   `GO — safe to apply 0001 on Supabase DEV`.
2. Use a disposable Supabase DEV project. The approved migration role must be
   able to create objects in `public` and the signup trigger on `auth.users`.
   The approved first apply and **APPLY-001** output are now retained under
   `docs/evidence/issue-3/`. This harness does not apply the migration.
3. Connect with `psql` as the privileged DEV operator able to insert Auth test
   rows and `SET ROLE authenticated` / `SET ROLE anon`. Use a secure libpq
   service/password file; never commit credentials or put a service-role secret
   in the client. PostgreSQL 15+ is required by the existing schema.
4. Run from the repository root (example local libpq service name):

   ```sh
   psql "service=relio_dev" -X -v ON_ERROR_STOP=1 -f supabase/tests/integrity_rls.sql
   ```

The harness creates A/B Auth rows and fixtures inside one transaction. The real
Auth trigger creates their profiles; subsequent domain writes and assertions
run as `authenticated`, with A/B JWT claims, and then as `anon`. No Auth function,
role, or RLS policy is stubbed. The temporary assertion functions are SECURITY
INVOKER. Negative assertions require the exact SQLSTATE; zero-row RLS updates
are checked by row count. Fixed UUIDs intentionally abort on collision. The seed
is not required because system test categories are created in the transaction.

Every assertion emits a PASS notice; any mismatch aborts with nonzero psql exit.
Only a final completion line plus exit code 0 is a suite pass. `ROLLBACK` removes
all fixtures/functions and the temporary notification grant. On an error, psql
disconnect rolls back; if running interactively, explicitly `ROLLBACK` before
continuing. Never use this against production.

## Evidence still required in Supabase DEV

- Actual first-apply output and the approved role for APPLY-001, followed by all
  assertions in `integrity_rls.sql` (including all IDs in `RLS_TEST_PLAN.md`).
- Real Auth API signup/profile creation and Data API role/privilege behavior;
  the SQL fixtures test the database trigger, not HTTP signup or JWT validation.
- Concurrent ACC-004 in two sessions using disposable committed test fixtures:
  hold a new transfer uncommitted in session A, attempt to tombstone its source
  or destination in B, then commit A. B must wait and reject with `23514`.
  Reverse the order: hold the account tombstone uncommitted in B and insert or
  restore a transaction in A; after B commits, A must reject the unavailable
  account. Roll back failed work and remove disposable test fixtures as the DEV
  operator. Record both directions and both account ends. This is pending,
  not inferred from static inspection of the `FOR SHARE` checks.

No DEV test, first apply, or Grok approval is simulated by the static validator.
