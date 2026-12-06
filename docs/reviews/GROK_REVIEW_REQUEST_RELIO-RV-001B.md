# GROK REVIEW REQUEST — RELIO-RV-001B

**Scope:** Issue #2, approved H1–H3 and M1–M9 only.

**Branch:** `fix/lot0-preapply-integrity`

**PR:** https://github.com/free225-sys/relio/pull/1 (Draft; do not merge)

**Migration:** `0001_initial_schema.sql` is PRE-APPLY; no `0002`.

Review the new PR head reported by Codex and verify its SHA before review.
The implementation SHA is recorded in `docs/PROJECT_LOG.md`; a subsequent
documentation-only commit records that immutable SHA.

Read the AI agent protocol, technical foundation, sync queue contract, RLS test
plan, Issue #2, and Dev Lead decision on PR #1. Review only; keep one writer on
the migration. Do not apply it, initialize Expo, merge, or start Lot 1.

Review these changes:

- H1: both aggregates and final balance expression explicitly cast to bigint;
  active view inherits the type.
- H2: revision conflicts use `23514`, stable message prefix, and valid SQL
  `format()` placeholders; initial inserts require revision 1 (M3).
- H3: live source/destination references block account tombstones; account link
  checks take shared row locks. Restoring transactions revalidates live links.
- M1: all 12 RELIO helper/trigger functions revoke EXECUTE from PUBLIC, anon,
  and authenticated. Category predicates are inlined in invoker validators so
  revocation does not break ordinary writes or require new SECURITY DEFINER code.
- M2: one live contribution per non-null linked transaction, including updates
  and restoration; tombstone reuse and unlinked contributions remain possible.
- M4/M5: archived accounts/categories reject new or relocated links; unchanged
  historical rows still permit edits/tombstones.
- M6/M7: canonical lost-ACK update rule and any-history account freeze wording.
- M8: notification trigger allows authenticated changes to read_at only, even
  with broader grants; existing column grant remains.
- M9: rollback-only SQL harness plus reproducible static parser/coverage checks.

Focus on the trigger privilege interaction, exact revision error behavior,
account deletion/transaction restore and concurrent insertion, partial unique
index behavior, preservation of historical links, and harness correctness.
All database tests, real Auth/API integration, and concurrent execution remain
**PENDING Supabase DEV**. Static parsing is not a runtime pass or apply approval.

Report BLOCKER, HIGH, MEDIUM, LOW, ACCEPTED DECISIONS, TESTS TO ADD OR CHANGE,
and exactly one verdict:

- `GO — safe to apply 0001 on Supabase DEV`
- `GO WITH CHANGES — patch specific items first`
- `NO-GO — fundamental defect remains`

Only the final Dev Lead apply approval after this review unlocks first DEV
application. After approval, APPLY-001 and the DEV suite remain required gates.
