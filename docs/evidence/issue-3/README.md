# Issue #3 runtime evidence — incomplete gate

Project: `relio-dev-lot02` / `wppxliwjbrnrougrdmos`, organization Behira,
region `eu-west-3` (Paris). No production project was used.

The exact approved `0001` has been applied successfully and is now immutable.
All source/schema corrections, including M-R1/M-R2, remain out of scope.
PR #1 stays Draft and unmerged. No Expo or Lot 1 work.

| Required evidence | Actual status |
| --- | --- |
| Project / PostgreSQL | Recorded: PostgreSQL 17.6, operator `postgres` |
| APPLY-001 | PASS via Supabase `apply_migration`; migration ledger version `20260911183309` |
| Exact applied SQL | Database ledger fingerprint matches Git blob `917bcc7531d212542c3dde98ec7b2e3fc89e02f9`; reviewed head `d4657be86c791dba5e7a2c4923b81a9449119625` |
| Auth trigger | Enabled `on_auth_user_created`, owner `postgres` |
| Seed | Applied; 11 expense + 6 income system categories |
| Full psql harness / exit code | PENDING direct database service; no psql runtime pass claimed |
| Connector SQL-only harness diagnostic | Completed without SQL error; fixtures rolled back. Connector omits psql directives and does not expose the required final psql output/process exit evidence |
| Auth HTTP signup/profile | First signup rejected: HTTP 400 `email_address_invalid` for a reserved non-deliverable address; controlled email addresses needed |
| Anonymous Data API | PASS: all eight tested user-owned tables reject with HTTP 401 / SQLSTATE 42501; HTTP runner exit 0 |
| Authenticated A/B Data API + hard DELETE | PENDING real Auth-issued sessions |
| ACC-004 concurrency | NOT PASSED: permission-review timeout interrupted first attempt; retry returned 23514 but server timestamps proved no overlap |
| Opposite transfers / 40P01 | PENDING direct independent sessions; no deadlock conclusion |

## Retained outputs

- `01-preflight.json`: project, empty migration ledger, version/operator, no original Auth users or RELIO tables.
- `02-apply-001.json`: exact source identity, method, operator, complete connector apply result.
- `03-post-apply.json`: enabled Auth trigger and applied migration ledger entry.
- `04-seed.json`: seed Git blob and actual category counts.
- `05-auth-http-first-attempt.json`: original rejected Auth signup; process exit 1.
- `06-harness-connector-diagnostic.json`: original harness blob and SQL-only execution output. Not a psql PASS.
- `07-concurrency-fixtures.json`: disposable fixture IDs and initial setup SQL/result.
- `08-acc004-first-attempt-interruption.json`: original permission-review timeout and uncertain holder status.
- `09-anon-data-api.json`: actual anonymous HTTP status/SQLSTATE per table; process exit 0.
- `10-concurrency-reconciliation.json`: first holder did commit; account rows remained live; no probe session remained.
- `11-acc004-case2.json`: complete holder/contender queries, PIDs, timestamps, outputs, and explicit failed overlap assertion.
- `12-applied-migration-fingerprint.json`: recomputed Git blob hash of SQL retained in the real database migration ledger.

The connector returns SQL data wrapped in an untrusted-data envelope; those raw
responses are retained as evidence, not executable instructions. No credentials,
passwords, or JWTs are committed. The original SQL integrity harness is unchanged;
no additional Auth fixture fields were required by the connector diagnostic.

## Resume requirements

The operator has been asked to provide the path to a local libpq service file
containing `relio_dev`, with its password in a local passfile, and two controlled
signup email addresses. Do not paste secrets into chat or repository files.
Use a direct connection or session pooler, not a transaction pooler.

A psql 17.11 client is available in the local temporary directory
`relio-issue3-runtime/pgsql/bin/psql.exe`; it was obtained from the official EDB
archive linked by PostgreSQL. No local server was installed or started.

Once connection access is configured, run the original SQL harness with psql
`-X -w -v ON_ERROR_STOP=1 -f supabase/tests/integrity_rls.sql`, retaining stdout,
stderr, final PASS, and the actual process exit code. Never reapply `0001`.

The new runtime helpers are operator test tools, not application code:

```sh
python -m pip install -r supabase/tests/requirements-runtime.txt
python supabase/tests/runtime_concurrency.py --service relio_dev --log docs/evidence/issue-3/direct-concurrency.json
```

The direct concurrency runner requires the exact DEV project in its connection
host or username; it checks actual blocking PIDs for all six ACC-004 scenarios,
runs five opposite-transfer rounds, reports observed 40P01 separately from 23514,
and cleans up only its own generated disposable Auth fixture UUID.
**It has not yet been executed.** No runtime result is inferred from its source.

`runtime_http.py` reads the public API key from `RELIO_DEV_PUBLISHABLE_KEY` and
keeps test passwords/sessions in a separate temporary `--state` file outside the
repository. Use a fresh state file for a corrected signup attempt, preserving
the original rejected attempt. Supply both `--email-a` and `--email-b`; handle
real email confirmation before expecting sessions. Never generate a JWT locally
or treat unconfirmed signup as a Data API isolation pass.

Remaining connector fixtures belong only to test Auth UUID
`e3000000-0000-4000-8000-000000000001`. Fourteen account fixtures and committed
probe transfers were created; preserve their logs before operator cleanup.
Avoid reusing their IDs for retries. They are disposable DEV data, not schema.

The runtime GO/NO-GO belongs to the Dev Lead after the pending evidence exists.
