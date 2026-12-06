# RELIO — Lot 0 Acceptance Checklist
**Scope:** Narrow Lot 0 approved by Dev Lead on 2026-09-11.

> **Note — 2026-12-06.** Lot boundaries now follow the review document ("RELIO — Revue
> fonctionnelle et plan de développement"). Its lot 0 ends when the empty app installs on an
> Android test phone and navigates between all 39 routes. The offline items below move to lot 2.
> This checklist is kept as the record of the September work.

## Repository
- [x] Private RELIO repository created
- [x] `main` and `develop` configured
- [x] README and AI Agent Protocol committed
- [x] GitHub review workflow available to Grok

## Database foundation
- [x] Initial schema drafted
- [x] Lot 0.1 pre-apply integrity patch prepared
- [x] Cross-owner account/goal/transaction references constrained
- [x] Authenticated hard DELETE removed from synchronized domain tables
- [x] Revision-step enforcement designed
- [x] Budget uniqueness made tombstone-compatible
- [x] Auth profile trigger added
- [x] Category-kind validation added
- [x] RELIO 1.0 cross-currency transfer rejection added
- [x] Active vs historical balance projections defined
- [ ] Grok RELIO-RV-001 review resolved
- [ ] Supabase DEV created
- [ ] `0001` applied for first time
- [ ] seed applied
- [ ] RLS/integrity suite passes

## Mobile foundation
- [x] Expo TypeScript app initialized on current stable Expo SDK
- [x] Expo Router configured
- [x] Android application identifier approved
- [x] Supabase public config wired
- [ ] EAS initialized
- [ ] first Android development build runs on device

## Offline foundation — narrow Lot 0
- [x] sync queue contract documented
- [ ] `expo-sqlite` initialized
- [ ] `PRAGMA user_version` migration path implemented
- [ ] persistent `sync_queue` implemented
- [ ] client UUID v4 generation tested
- [ ] queue persists across restart
- [ ] local entity + outbox atomic-write helper represented in code/tests

### Explicitly not required in Lot 0
- complete expense feature
- end-to-end offline expense sync
- reconnect-to-Supabase sync test
- conflict-resolution UI
- production pull engine

## Security
- [x] Secure Storage Strategy documented
- [ ] no service-role key in repo/app
- [x] `.env.example` placeholders only
- [ ] session storage behavior validated on Android build
- [ ] Android backup policy configured before preview/release

## CI
- [x] lint
- [x] TypeScript typecheck
- [x] unit tests
- [ ] GitHub Actions green

## Lot 0 GO gate
Lot 1 starts only after Grok review is resolved, Supabase DEV tests pass, Expo shell builds, SQLite queue foundation exists, and CI is green.
