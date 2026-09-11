# RELIO — Lot 0 Acceptance Checklist
**Scope:** Narrow Lot 0 approved by Dev Lead on 2026-09-11.

## Repository
- [ ] Private RELIO repository created
- [ ] `main` and `develop` configured
- [ ] README and AI Agent Protocol committed
- [ ] GitHub review workflow available to Grok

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
- [ ] Expo TypeScript app initialized on current stable Expo SDK
- [ ] Expo Router configured
- [ ] Android application identifier approved
- [ ] Supabase public config wired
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
- [ ] `.env.example` placeholders only
- [ ] session storage behavior validated on Android build
- [ ] Android backup policy configured before preview/release

## CI
- [ ] lint
- [ ] TypeScript typecheck
- [ ] unit tests
- [ ] GitHub Actions green

## Lot 0 GO gate
Lot 1 starts only after Grok review is resolved, Supabase DEV tests pass, Expo shell builds, SQLite queue foundation exists, and CI is green.
