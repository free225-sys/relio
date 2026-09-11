# RELIO

**RELIO** is a personal-finance mobile application by **Relais IT**.

## Status
Lot 0 — technical foundation.

## Stack
- Expo / React Native / TypeScript
- Expo Router
- Supabase Auth + PostgreSQL + RLS
- Expo SQLite for offline-first behavior
- EAS for Android/iOS delivery

## Mandatory reading
Before modifying the project:
1. `docs/RELIO_TECHNICAL_FOUNDATION.md`
2. `docs/AI_AGENT_PROTOCOL.md`
3. `docs/SYNC_QUEUE_CONTRACT.md`
4. `docs/SECURE_STORAGE_STRATEGY.md`
5. `docs/RLS_TEST_PLAN.md`
6. current files in `supabase/migrations/`

## Product invariants
- XOF is the default currency.
- Money is stored as integers.
- Transfers are neither income nor expenses.
- Account balances are derived, not manually maintained.
- Recurring templates do not automatically post transactions in MVP.
- User-owned data is protected by RLS.
- Normal expense capture must work offline.
