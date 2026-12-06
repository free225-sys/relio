# RELIO — Technical Foundation Brief
**Product:** RELIO  
**Publisher:** Relais IT  
**Lot:** 0 — Technical foundation  
**Status:** Approved foundation for implementation  
**Primary platform:** Android  
**Secondary platform:** iOS-compatible from day one  
**Primary currency:** XOF / FCFA

> **Note — 2026-12-06 (Dev Lead).** The document "RELIO — Revue fonctionnelle et plan de
> développement" (https://claude.ai/artifact/BecqGrHjzdoCK5wH41k46K) now prevails wherever it
> contradicts this brief. Known differences: sign-in uses phone **or** email with a verification
> code (section 4); the lot plan and lot boundaries follow the review document (SQLite and the
> sync queue move to its lot 2); Claude replaces Codex as implementation owner (section 15).

## 1. Product objective
RELIO is a personal-finance mobile application focused on fast expense capture, clear monthly visibility, budgets, accounts, recurring payments, savings goals, and useful financial insights.

Core UX rule: **a normal expense must be recordable in less than 10 seconds**.

RELIO is not a bank, not a trading application, and not an accounting ERP.

## 2. Frozen technical stack
- Expo + React Native + TypeScript
- Expo Router
- Supabase Auth
- Supabase PostgreSQL
- Supabase Row Level Security
- `expo-sqlite` for the local database
- `expo-secure-store` for sensitive local material
- `expo-local-authentication` for biometric re-unlock
- EAS Build / EAS Update / EAS Submit
- Private GitHub repository
- Android first, iOS compatible
- No mandatory custom backend for MVP; use Supabase Data API/RPC where appropriate

Use the current stable Expo SDK when the repository is initialized. Do not pin an older SDK merely to match a prototype.

## 3. Non-negotiable product rules
### 3.1 Money
All monetary values are stored as integers in the currency's minor unit.

For XOF:
- `12 500 FCFA` is stored as `12500`
- never use floating-point arithmetic for money

Every financial row stores a `currency_code` even though MVP defaults to XOF.

### 3.2 Account balance
An account balance is derived from:
- opening balance
- income credited to the account
- expenses debited from the account
- incoming transfers
- outgoing transfers

Do not store a mutable current balance as the source of truth.

### 3.3 Monthly metrics
- **Total balance:** sum of all active account balances
- **Monthly income:** sum of `income` transactions in the selected period
- **Monthly expenses:** sum of `expense` transactions in the selected period
- **Budget remaining:** budget limit minus eligible expense transactions
- **Transfers:** never count as income or expense

### 3.4 Transfers
A transfer is a single financial transaction with source account, destination account and amount.

Example: Wave → Cash: 50 000 XOF
- Wave impact: -50 000
- Cash impact: +50 000
- Monthly income impact: 0
- Monthly expense impact: 0

### 3.5 Recurring transactions
MVP recurring items are **templates/reminders**, not automatic ledger postings.

When a recurring payment becomes due:
1. RELIO notifies the user.
2. The user confirms or edits the transaction.
3. Only then is the real transaction recorded.

### 3.6 Savings goals
Savings goals track earmarked progress and do not change total wealth by themselves.

A goal contribution:
- is not an expense
- is not income
- can optionally reference a real transfer/account movement later

MVP must never double-count a goal contribution as a financial expense.

## 4. Authentication
MVP authentication:
- email + password
- password reset
- persistent authenticated session
- biometric local re-unlock after first successful sign-in
- logout
- session revocation support

Phone number is stored in the profile but phone OTP/password login is deferred until an SMS provider is explicitly configured.

Never store the user's password locally.

Biometric authentication protects local app access; it does not replace Supabase authentication.

## 5. Primary domain model
### profiles
User profile and preferences.

### accounts
Money containers: cash, mobile money, bank, card, other.

### categories
Expense/income classification. Categories can be system defaults or user-created.

### transactions
Single source of truth for financial movements. Kinds: expense, income, transfer.

### budgets
Monthly/category limits.

### recurring_templates
Future recurring reminders.

### savings_goals
Target amount and target date.

### goal_contributions
Progress toward goals; non-ledger by default.

### notifications
In-app notification records.

## 6. Offline-first architecture
RELIO must remain usable when internet connectivity is poor or absent.

### Local data
`expo-sqlite` stores:
- accounts
- categories
- transactions
- budgets
- recurring templates
- savings goals
- pending sync operations
- minimal cached profile/settings

### Write flow
1. Generate UUID on device.
2. Validate locally.
3. Write locally immediately.
4. Update local derived UI.
5. Add operation to `sync_queue`.
6. Synchronize when network is available.
7. Mark operation synced after server acknowledgement.

The user must not wait for the network to record a normal expense.

### Conflict strategy
**Low-risk preferences/categories:** latest valid revision can win.

**Financial transactions:** optimistic revision numbers; server accepts an update only when the base revision matches the current revision. Conflicts are surfaced; never silently overwrite conflicting financial data.

**Deletes:** use soft deletion (`deleted_at`) for synchronized financial records and propagate tombstones.

### IDs
Use client-generated UUID v4 so offline rows synchronize without ID remapping.

## 7. Security model
Every user-owned table must have RLS enabled.

General rule: `auth.uid() = user_id`.

No service-role key may ever be embedded in the mobile application.

Only public/publishable Supabase credentials are permitted in the app; security depends on Auth + RLS.

Sensitive local values:
- use SecureStore when appropriate
- do not write tokens or secrets into logs
- do not include production secrets in `.env.example`

## 8. Suggested Expo structure
```text
relio/
├─ app/
│  ├─ _layout.tsx
│  ├─ (public)/
│  │  ├─ splash.tsx
│  │  ├─ onboarding.tsx
│  │  ├─ sign-in.tsx
│  │  ├─ sign-up.tsx
│  │  └─ forgot-password.tsx
│  ├─ (app)/
│  │  ├─ _layout.tsx
│  │  ├─ (tabs)/
│  │  │  ├─ _layout.tsx
│  │  │  ├─ index.tsx
│  │  │  ├─ transactions.tsx
│  │  │  ├─ budgets.tsx
│  │  │  └─ profile.tsx
│  │  ├─ transaction/new.tsx
│  │  ├─ transaction/[id].tsx
│  │  ├─ analytics.tsx
│  │  ├─ goals.tsx
│  │  ├─ accounts.tsx
│  │  ├─ recurring.tsx
│  │  └─ notifications.tsx
│  └─ lock.tsx
├─ src/
│  ├─ components/
│  ├─ features/
│  ├─ db/local/
│  ├─ db/sync/
│  ├─ lib/
│  ├─ hooks/
│  ├─ services/
│  ├─ stores/
│  ├─ theme/
│  ├─ types/
│  └─ validation/
├─ supabase/migrations/
├─ docs/
├─ assets/
├─ .env.example
└─ README.md
```

## 9. UI implementation rules
The Claude Design prototype is the visual reference, not production source code.

Implementation must:
- reproduce the approved hierarchy and spacing
- retain the green fintech identity
- retain RELIO branding
- use reusable native components
- remain responsive across common Android screen sizes
- use accessible touch targets
- use French end-user copy for MVP

Do not paste prototype HTML as the application architecture.

## 10. Core screens for first implementation
1. Splash
2. Onboarding
3. Sign in
4. Sign up
5. Forgot password
6. Lock / biometric re-unlock
7. Home
8. Quick Add Expense
9. Transactions
10. Transaction detail
11. Accounts
12. Budgets
13. Analytics
14. Goals
15. Recurring
16. Notifications
17. Profile

## 11. MVP exclusions
Explicitly excluded from RELIO 1.0 unless re-approved:
- Wave API synchronization
- Orange Money API synchronization
- bank aggregation/open banking
- card transaction ingestion
- investment advice
- credit scoring
- crypto/trading
- shared/family wallets
- business accounting
- automatic financial posting from recurring templates

## 12. Testing baseline
Minimum automated coverage:
- money arithmetic
- account balance derivation
- transfer exclusion from income/expense
- budget calculations
- recurring due-date calculations
- auth route protection
- RLS verification
- offline queue serialization
- sync conflict detection

Minimum device QA:
- Android small screen
- Android mid-size
- offline add expense
- reconnect and sync
- logout/login
- biometric lock
- app restart with persisted local data

## 13. Git strategy
Branches:
- `main` — production-ready
- `develop` — integration
- `feat/<scope>-<short-name>`
- `fix/<scope>-<short-name>`

No direct feature commits to `main`.

Required for merge:
- typecheck
- lint
- tests
- migration review when database changes
- update AI agent documentation when architecture/rules change

## 14. Lot 0 exit criteria
Lot 0 is complete only when:
- [ ] private GitHub repository exists
- [ ] Expo/TypeScript project initialized
- [ ] Expo Router configured
- [ ] Supabase development project exists
- [ ] initial SQL migration applied
- [ ] RLS enabled and tested
- [ ] `.env.example` committed with no secrets
- [ ] local SQLite layer initialized
- [ ] sync queue contract documented
- [ ] design prototype stored as reference
- [ ] AI agent protocol committed
- [ ] CI runs lint + typecheck + tests
- [ ] first Android development build starts successfully

After these checks, begin Lot 1 authentication and application shell.

## 15. Dev Lead addendum — Lot 0.1 integrity decisions (2026-09-11)

This addendum resolves the document conflict identified during Grok review.

### Lot 0 scope
RELIO uses the **narrow Lot 0** definition. Lot 0 requires the Expo shell, Supabase DEV schema/RLS foundation, SQLite initialization/versioning, persistent sync queue, queue contract, CI, and first Android development build. It does not require the complete offline expense/reconnect feature.

### Database integrity decisions
Before first application of `0001`:
- cross-user account/goal references are constrained;
- category ownership/kind is validated;
- synchronized domain rows are soft-deleted by mobile clients;
- updates advance revision exactly by one;
- live budget uniqueness ignores tombstones;
- Auth signup creates a profile;
- cross-currency transfers are rejected in RELIO 1.0;
- active and historical balance projections are separated;
- syncable domain IDs are client-generated.

### Multi-agent workflow
- Codex: implementation owner.
- Grok: architecture/ledger/PostgreSQL/RLS/sync reviewer.
- Dev Lead: arbitration and GO/NO-GO.
- One writer per unapplied migration.
- Applied migrations are immutable.
