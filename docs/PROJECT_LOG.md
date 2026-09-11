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
