# RELIO — Project Log

## 2026-09-11 — Lot 0 foundation started

### Decisions
- Product name: RELIO
- Publisher: Relais IT
- Mobile stack: Expo + React Native + TypeScript
- Navigation: Expo Router
- Backend/data: Supabase PostgreSQL/Auth/RLS
- Offline: Expo SQLite + persistent sync queue
- Android first, iOS compatible
- XOF first, multi-currency-ready storage
- Transfers excluded from income/expense
- Recurring templates require user confirmation before posting
- External Wave/Orange Money/bank synchronization excluded from MVP

### Artifacts created
- Technical Foundation Brief
- AI Agent Protocol
- Lot 0 Acceptance Checklist
- Initial Supabase migration
- Default category seed
- `.env.example`

### Next action
Initialize the private GitHub repository, Expo project, and Supabase development project, then apply the initial migration and run RLS tests.

## 2026-09-11 — Lot 0.1 pre-apply integrity patch prepared

### Trigger
Grok review found a Lot 0 scope conflict and pre-apply schema integrity risks.

### Dev Lead decisions
- Narrow Lot 0 approved.
- Codex remains implementation owner.
- Grok accepted as architecture/ledger/RLS/sync reviewer.
- GitHub will be the review channel once the repository exists.

### Changes prepared
- Cross-owner FKs and validation
- Mobile hard DELETE removed
- Revision enforcement
- Tombstone-compatible budget uniqueness
- Auth profile trigger
- Category-kind/currency integrity
- Active balance projection
- Explicit API privileges
- Opening balance freeze after first movement

### Docs added
- `SYNC_QUEUE_CONTRACT.md`
- `SECURE_STORAGE_STRATEGY.md`
- `RLS_TEST_PLAN.md`
- `reviews/GROK_REVIEW_REQUEST_RELIO-RV-001.md`

### Gate
Do not apply `0001` yet. Grok review RELIO-RV-001 must be resolved first.

### Dev Lead self-review follow-up
- Added immutable ID/owner/created-at guards for syncable domain rows.
- Account currency now freezes with opening balance after any financial history.
- Link validators revalidate only when link semantics change, so tombstone updates on historical rows remain possible after linked categories/accounts are archived or soft-deleted.

## 2026-09-11 — GitHub repository initialized

### Repository
- Private repository: `free225-sys/relio`
- Default branch: `main`
- Integration branch: `develop`
- Review branch: `fix/lot0-preapply-integrity`
- Grok has GitHub access for direct review.

### Foundation committed for review
- README and AI agent governance
- Lot 0 checklist and project log
- technical foundation
- sync queue contract
- secure storage strategy
- RLS/integrity test plan
- `supabase/migrations/0001_initial_schema.sql`
- `supabase/seed.sql`
- Grok review request `RELIO-RV-001`

### Verification
The committed `0001_initial_schema.sql` Git blob SHA matches the prepared Lot 0.1 source snapshot: `49177d34253c695a2006d789565e89a2898a8df4`.

### Next gate
Open the Lot 0.1 pull request and obtain Grok's `RELIO-RV-001` verdict before applying the migration to Supabase DEV.

## 2026-09-11 — Issue #2 / RELIO-RV-001 approved corrections

### Scope completed
- Implemented the Dev Lead-approved H1–H3 and M1–M9 on `fix/lot0-preapply-integrity` for Draft PR #1.
- H1: explicit bigint balance aggregates/result; H2: non-transient `23514` revision conflicts with the stable prefix and corrected SQL `format()` placeholders; H3: account tombstones reject live source/destination references.
- M1: revoked EXECUTE on all 12 RELIO helpers/triggers from PUBLIC, anon, authenticated. Inlined category checks in invoker validators so valid mobile writes still work without new SECURITY DEFINER privileges.
- M2/M3: live contribution/transfer uniqueness and revision-1 creation guards on all seven syncable domain tables.
- M4/M5: archived account/category rejection for new and relocated links, preserving unchanged historical edits/tombstones.
- Account lookups lock referenced rows against concurrent tombstoning; transaction restoration revalidates links so a deleted account cannot acquire a live reference via restore.
- M6/M7: documented canonical lost-ACK UPDATE acknowledgement and any-history opening balance/currency freeze.
- M8/M9: notification read_at-only trigger plus executable SQL integrity/RLS harness, covering the full current plan and strengthened accepted cases.
- Preserved integer money, the single-row transfer, derived balances, RLS ownership, client UUIDs, and tombstones. No architecture/product expansion; no deferred M10/LOW implementation.

### Files changed
- `supabase/migrations/0001_initial_schema.sql`
- `supabase/tests/integrity_rls.sql`
- `supabase/tests/validate_static.py`
- `supabase/tests/requirements-static.txt`
- `supabase/tests/README.md`
- `docs/SYNC_QUEUE_CONTRACT.md`
- `docs/RLS_TEST_PLAN.md`
- `docs/PROJECT_LOG.md`
- `docs/reviews/GROK_REVIEW_REQUEST_RELIO-RV-001B.md`

### Migration status
`0001` modified directly under the explicit pre-apply authorization. No `0002`
created; no migration executed against Supabase or a substitute database.
No Expo initialization or Lot 1 work. PR #1 remains Draft and must not be merged.

### Tests executed without Supabase DEV
- PASS: `python supabase/tests/validate_static.py --parser-path .local-validation` with pinned pglast 7.10. Parsed 153 migration SQL statements / 18 PL/pgSQL functions and blocks; 1 seed statement; 159 harness SQL statements / 7 PL/pgSQL functions and blocks; 78 embedded test commands.
- PASS: executable assertion coverage for all 47 documented test IDs, including BAL-005, REV-005, ACC-004, ACC-002, SAV-001, REV-006, RPC-001, NOTIF-004, and APPLY-001.
- PASS: static audit of all 12 RELIO function revocations, no invoker calls to the revoked category helper, no new SECURITY DEFINER function, no transient business-conflict code, valid format templates, one PRE-APPLY migration, rollback-only harness.
- PASS: `git diff --check`.
- No application lint/typecheck/unit-test command exists yet: the repository has no Expo/package/CI setup. None was introduced for this patch.
- Static results are syntax/structure evidence only, not database test passes. The temporary parser installation is not part of the committed project.

### Tests pending Supabase DEV
- **ALL 47 RLS/integrity plan cases**, including the nine Issue #2 IDs, must run against the real DEV schema after apply authorization. SQL assertions use real A/B Auth fixtures and authenticated/anon roles; they were not executed or simulated here.
- APPLY-001: actual first apply under the approved migration role, creation of the enabled Auth signup trigger, and retained apply logs.
- Real Auth API signup/profile behavior and Data API permissions/JWT integration.
- Concurrent ACC-004 in both transaction-first and account-tombstone-first order, covering both account ends and restoration; procedure in the test README.

### Known risks / review limits
- PostgreSQL parsing cannot validate runtime relation resolution, grants, RLS behavior, Auth trigger installation, or concurrent locking. The SQL harness itself still needs its first real DEV execution.
- Shared account locks can introduce contention/deadlocks under concurrent account edits/transfers; DEV must validate the documented interleavings. Actual database serialization/deadlock failures remain distinct from `23514` business conflicts.
- Bigint overflow fails closed; JS exact-integer transport handling remains an implementation concern for the future client, not a scope expansion here.
- Inlined category predicates must remain aligned across transaction/budget/recurring validators; the archived-link and ownership tests cover those paths in DEV.
- The design prototype artifact (M10), Expo, SQLite, and other Lot 0 exit items remain outside this issue.

### Acceptance and next gate
All approved pre-apply implementation, documentation, harness, and available
static-validation requirements are completed. Database execution/first-apply
acceptance is **PENDING**, not claimed satisfied. Next: Grok **RELIO-RV-001B** on
the new PR head, then Dev Lead verdict. Only `GO — safe to apply 0001 on Supabase
DEV` unlocks first application. Do not merge PR #1 or start Lot 1.

### Commit provenance
- Final implementation commit SHA: `dfd668a98958185361ed7ac9b3aa85cb3c15b04c`.
- Reviewed migration blob SHA: `917bcc7531d212542c3dde98ec7b2e3fc89e02f9`.
- This subsequent log-only commit records the immutable implementation SHA;
  no code, SQL, tests, or approved decisions changed after that implementation
  commit. A commit cannot embed its own hash in its tracked contents.
- Final PR head SHA: resolve the log-only commit with
  `git log -1 --format=%H -- docs/PROJECT_LOG.md` on this branch. Its literal SHA
  is reported by Codex after push and verified against GitHub PR #1.
- Final supplementary checks: Python validator source compilation, UTF-8
  documentation checks, and `git diff --cached --check` passed. Temporary parser
  files were removed before committing; only the nine listed files are included.

## 2026-09-12 — Issue #3 first DEV apply; runtime gate incomplete

### Authorization and target
- Read the protocol, foundation, RLS plan, test README, Issue #3, and latest Dev Lead PR #1 comment in the required order.
- Dev Lead GO on PR #1 authorizes first apply of reviewed head `d4657be86c791dba5e7a2c4923b81a9449119625`, migration blob `917bcc7531d212542c3dde98ec7b2e3fc89e02f9`.
- User selected Behira / Paris. Supabase quoted 0 per month and its cost-confirmation flow completed.
- Created disposable `relio-dev-lot02`, ref `wppxliwjbrnrougrdmos`, region `eu-west-3`. The unrelated `fm_track` project was not used.
- Preflight: PostgreSQL 17.6, role/session user `postgres`, empty migration ledger, no RELIO tables, zero Auth users.

### Completed real execution
- **APPLY-001 PASS:** exact reviewed SQL applied through Supabase `apply_migration`; returned `success: true`. Ledger version `20260911183309`, name `0001_initial_schema`.
- Recomputed the Git blob hash from the ledger's stored SQL (one statement, 35,763 bytes): exact match `917bcc7531d212542c3dde98ec7b2e3fc89e02f9`.
- Enabled `auth.users.on_auth_user_created` verified; function owner `postgres`.
- Applied reviewed seed blob `fc92a6f9c14325cd9a18fc2b60ae6c99abe07727`; verified 11 expense and 6 income system categories.
- SQL-only connector diagnostic of the original integrity harness completed without error; Auth fixtures rolled back. This is **not** the required psql final PASS/exit-code gate.
- Real anonymous Data API requests: eight user-owned tables denied with HTTP 401 and SQLSTATE 42501; HTTP runner exit 0.
- Official psql 17.11 client extracted to local temporary storage; no local database installed or simulated.

### Observed failures / incomplete attempts
- First real Auth HTTP signup returned HTTP 400 `email_address_invalid` for the reserved non-deliverable test address; process exit 1 retained. No Auth session or profile PASS claimed.
- First ACC-004 connector probe: automatic permission review timed out during monitoring. Reconciliation proved the holder transfer committed, account stayed live, and no probe session remained. No overlap/result PASS claimed.
- Second ACC-004 probe: expected 23514 returned, but server timestamps showed contender execution started after holder completion. Recorded `overlap: false`, `passed: false`; stopped further connector concurrency attempts.
- Original failures retained before any retry. No observed Auth fixture-column error; `integrity_rls.sql` was not modified.

### Pending / required operator input
- Direct libpq service/passfile access is required for psql and independent sessions. Asked for the path to configured service `relio_dev`; no database credential was available in the workspace or connector. Dashboard browser was signed out.
- Asked for two controlled email addresses/aliases and real confirmation flow for Auth-issued JWTs.
- Required psql full harness final PASS + process exit 0 remains pending.
- Auth HTTP signup/profile, authenticated JWT A/B isolation and Data API hard DELETE rejection remain pending.
- All six ACC-004 direct-session concurrency cases and opposite transfers / 40P01 observation remain pending. Prepared a runner that observes actual blocking PIDs; it is unexecuted.

### Files changed / validation
- `docs/evidence/issue-3/`: sanitized raw apply/seed/diagnostic/HTTP/concurrency outputs and resumable evidence index.
- `supabase/tests/runtime_http.py`: real HTTP probe runner; passwords/tokens stored only in a local temporary state file outside Git.
- `supabase/tests/runtime_concurrency.py` and `requirements-runtime.txt`: direct-session probes with pinned driver dependency, no schema changes.
- `supabase/tests/README.md`, `docs/RLS_TEST_PLAN.md`, and this log: updated apply/runtime status.
- Evidence JSON parsing and Python source compilation pass. Runtime evidence remains explicitly separated from static checks and unexecuted test source.

### Immutability, risks, and next action
- `0001` is now applied and immutable. Its file/blob was not changed. No `0002`, Expo, Lot 1, M-R1, M-R2, or M-R3 schema rewrite.
- PR #1 remains Draft and unmerged; there is **no runtime GO**.
- Connector scheduling did not establish concurrent execution; only direct-session evidence can close these concurrency gates.
- Disposable connector fixtures remain under test Auth UUID `e3000000-0000-4000-8000-000000000001`; log retained before any later cleanup. No production data or secrets were used.
- Resume from configured direct credentials and controlled signup emails, complete the pending gates, then return all evidence to Dev Lead for runtime GO/NO-GO. Never reapply `0001` to this project.

## 2026-12-06 — Change of reference and implementation owner; Lot 0 Expo shell

### Dev Lead decisions (Wilkam)
- The document "RELIO — Revue fonctionnelle et plan de développement" (Claude Docs,
  https://claude.ai/artifact/BecqGrHjzdoCK5wH41k46K) now prevails over the September documents
  wherever they conflict. Its 39 routes, business rules and 8-lot plan are the reference.
- Claude is now the implementation owner for all lots (replaces Codex). Grok reviews are optional.
- Validated: manual entry in V1 (no Wave/Orange Money/bank sync); Expo + Supabase; Android first;
  sign-in by phone or email with a verification code (supersedes "email + password, phone later";
  an SMS provider is needed for phone codes, lot 1).
- Android application identifier: `com.relaisit.relio`.
- Kept from September: Supabase DEV project `relio-dev-lot02` (Paris) and applied migration `0001`,
  which match the review document's business rules. `0001` stays immutable.

### Scope completed (branch `feat/lot0-expo-shell`, based on `fix/lot0-preapply-integrity`)
- Expo SDK 58 / React Native 0.88 / TypeScript strict app at the repository root.
- Expo Router with the 39 routes of the plan: `(auth)` access group, `(tabs)` with a custom tab bar
  and centre + button, stacked pages, form sheets. Every route renders a placeholder that states its
  purpose and lot and links to the screens it opens.
- Design tokens from the prototype (colours, Plus Jakarta Sans, Material icons); text greys darkened
  to reach 4.5:1 contrast. Default categories and account presets. Provisional icon and splash.
- FCFA formatting helpers (integer amounts, thin no-break space, typographic minus, masking).
- Supabase client from `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`;
  `null` until configured. No secret in the repository.
- `eas.json` (preview APK, production app bundle), GitHub Actions CI (typecheck, lint, tests,
  Android bundle).

### Tests run
- `npm run typecheck`, `npm run lint`: pass.
- `npm test`: 50 tests pass (money formatting; route catalogue: 39 routes, each file exists,
  links resolve, every route reachable from the splash screen).
- `npx expo export --platform android`: Hermes bundle builds.
- Web export checked in a 390 × 844 browser: tab bar, + button → Ajouter → Nouvelle dépense.

### Not done / next
- First Android build on a device (needs the Dev Lead's Expo account for EAS).
- Supabase DEV URL and publishable key in `.env.local` / EAS environments.
- Issue #3 runtime gates (psql harness, Auth JWT A/B, ACC-004 concurrency) remain open; they are
  needed before real data flows in lots 1–2.
- Lot 1: access and security (sign-up with code, sign-in, reset, biometrics, PIN, lock).

## 2026-12-06 — Supabase DEV wired into the app

- `.env` now holds the public settings of `relio-dev-lot02` (URL + publishable key) and is
  versioned: both values are public by design; data security relies on Auth + RLS. Production
  builds will override them through the EAS `production` environment. A test fails if a secret
  key ever appears in `.env`.
- `checkSupabaseHealth()` calls `/auth/v1/health` with the publishable key; the splash placeholder
  shows the result (connected / key refused / unreachable / not configured).
- Jest: AsyncStorage mocked in `jest.setup.ts`; 55 tests pass. The Android bundle includes the
  configuration.
- The sandbox used for development cannot reach Supabase, so the first real connection check is
  the first device build.
- Added manual workflow `APK de test Android` (EAS preview build). Needs repository secret
  `EXPO_TOKEN` from the Dev Lead's Expo account.

## 2026-12-06 — First Android test build

- Expo account `maro225`, project `@maro225/relio`; repository secret `EXPO_TOKEN` (token
  `github-actions-relio`) set by the Dev Lead's session.
- Workflow `APK de test Android` triggered by commit e500098 (`[apk]` marker); `eas init` linked
  the project, EAS generated the Android keystore.
- EAS build `ea841bd5-9c1d-4a86-b79b-e79cb539f3d7`: **succeeded**, preview profile, version
  0.1.0 (1), SDK 58, build time ≈ 20 min, artifact available 13 days.
- Install link: https://expo.dev/accounts/maro225/projects/relio/builds/ea841bd5-9c1d-4a86-b79b-e79cb539f3d7
- 2026-12-06 13:40 (device time): APK installed on the Dev Lead's Android phone. The splash
  screen reports "Supabase est branché et répond" for project `wppxliwjbrnrougrdmos`
  (`docs/evidence/lot0/android-splash-supabase-ok.jpg`). First real connection to Supabase DEV
  confirmed from a device.
- Remaining for Lot 0 sign-off: Dev Lead walk-through of the navigation, then merge PR #4.

## 2026-12-06 — Lot 1 (access and security), first implementation

### Decisions (Dev Lead)
- V1 sign-in by email only: password + 6-digit verification code. Phone sign-in deferred until an
  SMS provider is chosen.

### Scope
- `AuthProvider`: Supabase session, onboarding flag, PIN, biometrics, auto-lock 30 s after
  background, Supabase auto-refresh paused in background.
- Pure access rule `resolveRedirect` (onboarding/login → PIN creation → lock → app; password
  reset kept on its screen) applied by the root layout.
- Screens: splash, onboarding (3 slides), login, register, email code verification (+ resend),
  forgot password, code sent, reset password (code + new password), PIN creation and optional
  biometrics, lock screen (PIN pad, biometrics, 5 failures → 5 min block, "use my password").
- Session stored with an `expo-secure-store` chunked adapter (no plaintext AsyncStorage, per
  SECURE_STORAGE_STRATEGY §3). PIN stored only as salted, iterated SHA-256. Logout clears session,
  PIN, attempts and biometric flag even offline (§8). `android.allowBackup = false` (§7).
- Profile placeholder "Se déconnecter" now signs out.

### Tests
- 77 Jest tests pass (validation, French error mapping, PIN hashing and lockout, access rule,
  chunked secure storage). Typecheck and lint pass. Web render of access screens checked.

### Needed from Supabase dashboard (Dev Lead session)
- Email templates "Confirm signup" and "Reset password" must include `{{ .Token }}` (6-digit code).
- Built-in email service: only sends to project team addresses, a few emails per hour. A custom
  SMTP is required before real users (open question: Relais IT SMTP).

### Next
- Device test on APK; then Issue #3 Auth/RLS A/B isolation checks with two real accounts.

## 2026-12-06 — Email sending

- Dev Lead decision: RELIO emails (signup and reset codes) go through the Relais IT SMTP server,
  configured in Supabase (Authentication → Emails → SMTP Settings) before real users. The SMTP
  password is entered by the Dev Lead directly in the dashboard; it is never stored in the repo.

## 2026-12-06 — Supabase DEV email configuration; lot 1 APK

- Custom SMTP enabled: Hostinger `smtp.hostinger.com:465`, user and sender `contact@relaisit.com`,
  sender name "RELIO". Password typed by the Dev Lead in the dashboard (not known to Claude, not in Git).
- Templates "Confirm sign up" and "Reset password" rewritten in French with `{{ .Token }}`
  (6-digit code, subject includes the code). Email OTP length set from 8 to 6 digits; minimum
  password length set from 6 to 8 to match the app. "Confirm email" remains enabled.
- EAS build `f90a9b35-8bed-4c11-9361-bd2a02117d96` (commit d2422fb, lot 1): succeeded in 15 min.

## 2026-12-06 — Lot 2a: local database, sync engine, accounts

- Lot 1 validated on device by the Dev Lead and merged (PR #5).
- `expo-sqlite` local database `relio.db`, versioned with `PRAGMA user_version` (v1): accounts,
  categories (17 system categories seeded with the server IDs), transactions, `sync_queue` as in
  SYNC_QUEUE_CONTRACT §3. Local DB bound to the signed-in user; wiped on logout or user change (§18).
- Repository: every mutation writes the entity and its outbox row in one exclusive transaction (§2);
  creates at revision 1, updates/soft deletes at base+1 (§6); transfer = one row (§9); shape checks
  mirror `transactions_shape_ck`; opening balance frozen after any movement; accounts with live
  movements can only be archived. Balances derived (opening + in − out).
- Sync: FIFO, single-flight drain (§12), per-entity ordering; transient errors retried with
  exponential backoff + jitter (§11); duplicate-key / zero-row / `RELIO revision conflict` reconciled
  by fetching the server row and comparing canonical state before acknowledging (§7, §8); otherwise
  `blocked_conflict`; validation/permission errors → `failed_permanent`, data kept (§14).
  Pull by `(updated_at, id)` cursor, never overwriting rows with pending local mutations (§16).
  Triggers: login, app foreground, network back, 0.8 s after each local write.
- Screens: Mes comptes (total, balances, sync status, add account with presets Wave / Orange Money /
  MTN / Moov / cash / bank and opening balance), account detail (history, archive, delete).
- Tests: 94 Jest tests, 17 of them on a real in-memory SQLite (sql.js) with a simulated server that
  enforces the 0001 revision rules (offline retry, lost create ack, conflict, permanent failure, pull).
- Known limit: logging out with unsent mutations loses them (warning planned in lot 5).

## 2026-12-06 — Lot 2b: entry, transaction list, detail

- + menu → expense / income / transfer sheets: amount keypad (integers, `000` key), category grid
  (system categories), account chips (first account preselected, transfer excludes the source),
  optional details (today / yesterday / other date `JJ/MM/AAAA`, merchant or label, note).
- Transactions tab: month navigation, monthly income/expense totals (transfers excluded), search
  (label, merchant, note, category), kind chips, advanced filters sheet (account, category),
  grouped by day with day totals, sync status, empty states.
- Detail: amount, type, category, accounts, date, note; edit (same form, keeps original time if the
  day is unchanged), duplicate (dated now), delete with confirmation (soft delete, synced).
- Tests: 97 (date helpers added). Android bundle builds.
- Not yet: receipt photo (needs migration 0002 + storage bucket); home screen numbers (lot 3).

## 2026-12-06 — Lot 2 validated on device

- Dev Lead tested the lot 2 APK (build 63e2c5b0): accounts, expense, income, transfer, balances,
  airplane-mode entry then sync, search, filters, month navigation, edit, duplicate, delete — all OK.
- Receipt photo remains open (needs migration 0002 + private storage bucket).

## 2026-12-06 — Lot 3: home and budgets

- Local schema v2: `budgets` table (category null = global cap, `month_start` `AAAA-MM-01`,
  `alert_thresholds` stored as JSON text locally and sent as an array to `smallint[]`). Budgets go
  through the same outbox, revision +1 and pull cursor as accounts and transactions.
- Rules: calendar month; spent = live expenses of the category (transfers and deleted excluded);
  global = explicit cap if set, otherwise the sum of category budgets; status ok / attention
  (alert threshold reached) / dépassé (≥ 100 %); comparison with last month at the same date.
- Home: available (sum of account balances), month income/expenses, hide amounts (stored on the
  device), spending vs last month, monthly budget, top 4 categories, computed tip, 5 recent
  transactions, first-account prompt. Month shared with Transactions and Budgets.
- Budgets tab: global card, alert banner, category rows with status chips, empty state, copy last
  month's budgets. Editor sheet: category (or global), limit keypad, alert threshold 50/75/90/100,
  delete.
- Tests: 102 (5 budget tests incl. sync with array payload). Android bundle builds.
- Not in this lot: push notifications for alerts (notifications lot), charts in Analyse (lot 6).

## 2026-12-06 — Lot 3 validated on device

- Dev Lead tested the lot 3 APK (build 11ab39ba): home figures, hide amounts, month switching,
  category budgets and thresholds, global budget, edit/delete, copy last month, offline — all OK.
- PR #7 merged into develop.

## 2026-12-06 — Lot 4: analysis, savings goals, recurring payments

- Decisions (Dev Lead, 2026-12-06): a goal contribution is a simple record (no account movement);
  a recurring payment never creates a transaction by itself — it is proposed at its due date and
  confirmed (amount adjustable) or skipped.
- Supabase migration `0002_goal_withdrawals.sql`: `goal_contributions.amount_minor <> 0`
  (negative = withdrawal), withdrawals cannot link a transfer. Applied on relio-dev-lot02.
- Local schema v3: `savings_goals`, `goal_contributions`, `recurring_templates`, same outbox and
  pull cursor as the other entities.
- Goals: list with total saved, detail (deposit, withdrawal capped at the saved amount, history
  with long-press delete, mark as reached, edit, delete), form with icon, target, already saved,
  optional target date and suggested monthly effort.
- Recurring: monthly equivalent total, due payments to confirm (also on Home), list, form
  (expense/income, label, amount, frequency weekly/monthly/yearly, next due date, category,
  account, pause, delete), "Rendre récurrent" from a transaction.
  Known limit: a 31st falls back to the last day of short months and stays there.
- Analysis: periods 7 d / 30 d / 3 m / 6 m / 1 y, total, daily average, top category, biggest
  expense, trend bars with comparison to the previous period of the same length, last 4 months
  income vs expenses, category breakdown, cash flow and net savings, monthly tip.
- Tests: 109. Android bundle builds.

## 2026-12-07 — Lot 4 validated on device

- Dev Lead tested the lot 4 APK (build db0ed7f3): goals (deposit, withdrawal, reached), recurring
  payments (confirm, skip, pause, from a transaction), analysis periods — all OK.
- PR #8 merged into develop.

## 2026-12-07 — Lot 5: notifications and settings

- Decisions (Dev Lead, 2026-12-07): notifications are computed on the phone (no push server, no
  Firebase); export is CSV only; dark theme is postponed.
- Supabase migration `0003_delete_my_account.sql`: `delete_my_account()` security definer, for
  the signed-in caller only, removes all their rows then the auth user. Applied on relio-dev-lot02.
- Local schema v4: `local_notifications` (never synced). Types: budget threshold / over budget,
  recurring due, goal halfway / reached, week busier than the previous one (from Wednesday,
  +20 % and 5 000 FCFA). One alert per stable key. Android: at most 3 per day, none 21:00–8:00;
  recurring reminders scheduled at 9:00 on the due date (work with the app closed).
- Screens: real Profile tab (user card, grouped rows, unread badge, about, sign-out that first
  tries to send pending changes and warns if some would be lost), Notifications (list, read /
  unread, mark all read, per-type switches, Android permission), personal info (name), security
  (lock delay immediate / 30 s / 1 min / 5 min, biometrics on/off, change PIN, change password
  after checking the current one), categories (custom: add, rename, icon, archive, delete if
  unused), appearance (hide amounts by default), CSV export (this month, last month, this year,
  all; shared via the Android share sheet), privacy (what is collected, account deletion typed
  confirmation), help (FAQ, support e-mail), draft terms and privacy policy (to be validated by a
  lawyer before publication). Home bell shows an unread dot.
- New native modules: expo-notifications, expo-file-system, expo-sharing.
- Tests: 114. Android bundle builds.

## 2026-12-07 — Lot 5 validated on device

- Dev Lead tested the lot 5 APK (build a3a6b70d): profile, notifications and settings, security,
  custom categories, CSV export (file opened correctly: `RELIO-transactions-2026-12.csv`), name
  change, sign-out warning — all OK.
- PR #9 merged into develop. Next: lot 6 (quality).

## 2026-12-07 — Lot 6: quality

- Every local read goes through `useQuery`, which now catches failures: the last value stays on
  screen and a shared banner offers « Réessayer ». Expo Router `ErrorBoundary` at the root: a
  crashing screen shows a recovery screen instead of closing the app.
- Loading placeholders on Home, Transactions, Budgets, Goals (list and detail), Recurring,
  Accounts, Notifications and Analysis; empty states were already in place.
- Transactions list: progressive loading (100 rows, then 100 more near the bottom), smaller
  render window for entry-level phones.
- Accessibility: text follows the Android font size up to 1.4×, choice chips at 44 px, every
  icon-only button has a label (checked by script).
- Calculation tests: a « September » data set checks by hand that the 4 inconsistencies of the
  prototype do not come back (global budget, « Disponible » vs accounts total, Transport alert vs
  transactions, Netflix next due date). 118 tests.
- App version 0.6.0 (shown in Profil › À propos).

## 2026-12-07 — Lot 6 validated on device

- Dev Lead tested the lot 6 APK (build 104ac580, version 0.6.0): loading placeholders, large text,
  full journey without crash — all OK. PR #10 merged into develop.

## 2026-12-07 — Lot 7: publication preparation

- See `docs/PUBLICATION.md`. Blocked on Relais IT's D-U-N-S number (requested 2026-12-02, standard
  free process) before the Google Play organisation account can be created with
  contact@relaisit.com. Ready: AAB release workflow (`[aab]`), store listing, data safety answers,
  privacy policy and account deletion pages for relaisit.com, 512 icon and feature graphic,
  unneeded Android permissions blocked.

## 2026-12-07 — Colour redesign (« nature » palette)

- Dev Lead's request: apply the palette #131B2B, #20263C, #4D5B7A, #8490AC, #E6E7E4 to the whole
  project, logo included. Green #1B5E43 and lime #C9E265 are gone.
- Tokens (`src/theme/tokens.ts`): primary = slate #4D5B7A, dark cards and splash = night #20263C,
  text = ink #131B2B, accent on dark = mist #8490AC (was `lime`, renamed `accent`), tracks = stone
  #E6E7E4. Red and amber stay for errors and alerts (meaning, not decoration). Contrast checked:
  white on primary 6.8:1, primary on background 6.1:1, secondary text ≥ 5:1.
- Logo « R + mouvement » redrawn: white R on night, mist corner — app icon, adaptive icon
  background, splash, favicon, store icon 512, feature graphic, web pages for relaisit.com.
- Category colours stay distinct (needed to tell them apart); green ones moved to slate, Factures
  to night.
- `metro.config.js`: `.wasm` asset for the expo-sqlite web preview. Version 0.7.0.

## 2026-12-25 — Base de production relio-prod installée

- Projet Supabase `relio-prod` (`vzydumcwvkmzxlbqwrvp`) créé par Wilkam ; profil EAS `production` branché dessus.
- Migrations 0001 → 0003 et `seed.sql` exécutés en une transaction dans le SQL Editor par Wilkam
  (résultat : 9 tables, 9 avec RLS, 17 catégories). Le registre des migrations Supabase est donc vide :
  ne pas lancer `supabase db push` sans marquer d'abord 0001 à 0003 comme appliquées.
- Avant exécution : même SQL et `integrity_rls.sql` passés sur un PostgreSQL 16 local jetable (Auth simulée).
- Vérifié sur relio-prod avec la clé publique, sans connexion : lecture refusée sur les 9 tables et les
  2 vues, appel de `delete_my_account()` refusé.
- Réglages Auth et SMTP saisis par Wilkam. Vérifié : mot de passe ≥ 8, confirmation par e-mail exigée,
  e-mails d'inscription et de réinitialisation reçus.
- Inscription réelle par l'API avec le code à 6 chiffres : profil créé, 17 catégories, compte, dépense, solde,
  révision, et refus attendus (écriture pour autrui, DELETE, catégorie système, catégorie incohérente) : 11/11.
- `delete_my_account()` : compte de test supprimé, plus aucune donnée ni utilisateur.
- Reste : saisie du code de réinitialisation dans l'appli de production, isolation entre deux comptes réels.

## 2026-12-27 — Écarts entre l'appli et ses textes corrigés

- Suppression d'une transaction : le contenu est effacé localement et sur le serveur dans la même mutation
  (`SYNC_QUEUE_CONTRACT.md` §10). Aucune migration. Les transactions supprimées avant cette version ne sont pas
  nettoyées ; relio-prod n'a pas encore d'utilisateur.
- Export CSV effacé du cache (`src/data/exportFiles.ts`), Hostinger cité dans l'appli, étiquettes d'axe
  lisibles dans Analyse, « Dépassé » seulement au-delà de la limite.
- Vérifié : 126 tests, types, lint ; effacement accepté par les migrations 0001 à 0003 sur un PostgreSQL 16
  jetable, y compris avec un compte archivé ; écrans vus dans l'aperçu web avec des données fictives.
- Reste : partage puis effacement du CSV, et suppression d'une transaction, sur un téléphone Android.

## 2026-12-31 — Nouveau logo

- R dont la jambe est un arc brume, choisi par Wilkam parmi quatre propositions ; couleurs inchangées.
- Toutes les images viennent de `scripts/logo.js` (icône, icône adaptative, notification, lancement, fiche Play).
- Reste : voir l'icône sur un vrai téléphone. Aucune recherche de marque complète n'a été faite.

## 2026-12-31 — Clavier vérifié sur Android simulé

- 38 champs ouverts un par un avec le vrai clavier (Android 11 et 15) : tous entiers et au-dessus du clavier.
  L'ancienne version en cachait 8 (Android 15). Test : workflow « Test du clavier Android ».
- Reste : sur les écrans « code reçu par e-mail », le clavier ne s'ouvre pas seul quand l'écran est ouvert par un
  lien direct (seul cas testé) ; il s'ouvre en touchant les cases.

## 2026-12-31 — Mouvements et premier plan

- Demande de Wilkam : la partie avec laquelle on interagit passe au premier plan, partout dans l'appli.
- Règle : tout bloc affiché après un geste utilise `Reveal` (`src/components/Reveal.tsx`), placé dans `FormScroll` ou `Page`.
  Il apparaît en glissant et la page défile vers lui s'il n'est pas entier. `Banner` l'applique déjà.
- Saisie : ouvrir les détails replie le pavé ; toucher le montant le rouvre. Transitions entre écrans et onglets ajoutées.

## 2026-12-31 — Palette noir, blanc et vert

- Palette fournie par Wilkam (#FFFFFF, #F0F2F0, #C8CEC9, #4A4F4B, #121513) avec un vert réservé au positif
  (`colors.positive`, `colors.accent`) : revenu, budget tenu, objectif atteint, « Tout est enregistré », arc du logo.
- Ambre : budget proche de la limite. Rouge : dépassement, erreur. Icônes de catégories laissées en couleur.
- Logo et images de la fiche Play refaits (`scripts/logo.js`). Contrastes vérifiés par `contrast.test.ts`.
