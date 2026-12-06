# RELIO — Secure Storage Strategy
**Status:** Lot 0 policy; implementation finalized in Lot 1

## 1. Principles
RELIO never stores passwords, raw biometric data, or a Supabase service-role key.

## 2. Client Supabase configuration
Only the public project URL and publishable client key may be bundled.

## 3. Session persistence
The Supabase session storage adapter must not silently fall back to plaintext preferences.

Preferred path:
- test an `expo-secure-store` based async adapter on the real Android development build.

If platform/session-size constraints appear:
- stop;
- do not use plaintext AsyncStorage for refresh tokens without approval;
- return to Dev Lead for an encrypted-session-blob design.

## 4. Biometric unlock
Biometrics are a local re-unlock gate after normal Supabase authentication. They do not replace server identity. Do not store biometric templates.

## 5. SecureStore candidates
Use SecureStore for small sensitive values such as auth/session adapter material, app-lock state, device security identifiers, or future encryption keys. Do not store the financial database there.

## 6. SQLite
Financial data stays inside the application sandbox. Do not export the DB to shared storage or include it in diagnostics.

Database encryption beyond the OS sandbox is not a Lot 0 requirement and requires a separate threat-model decision.

## 7. Android backup
Production should default to `android.allowBackup = false` unless an explicit encrypted backup strategy is approved.

## 8. Logout
Required order:
1. stop sync;
2. attempt Supabase sign-out;
3. remove local session/auth material;
4. clear biometric/app-lock session state;
5. clear user-scoped SQLite domain data and sync queue for the MVP single-user local model;
6. return to public routes.

Local credentials are cleared even if remote sign-out cannot complete immediately.

## 9. Account switching
RELIO 1.0 does not keep two users' offline financial datasets active on one installation.

## 10. Logging
Never log tokens, passwords, complete transaction payloads, notes, receipts, or account identifiers beyond what is necessary for diagnosis.

## 11. App switcher/privacy
Before release, evaluate obscuring sensitive screens when RELIO backgrounds. Lock timeout must prevent amounts remaining visible after the app is considered locked.

## 12. Acceptance tests
Lot 1 must verify restart persistence, logout wipe, cross-account local isolation, biometric failure handling, no service-role in the bundle, and Android-device behavior of the chosen session adapter.
