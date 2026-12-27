# RELIO — Sync Queue Contract
**Status:** Lot 0 approved contract  
**Implementation milestone:** queue storage in Lot 0; full push/pull behavior in Lot 5

## 1. Scope decision
RELIO uses the **narrow Lot 0** definition.

Lot 0 must provide:
- a versioned SQLite database;
- a persistent `sync_queue` table;
- an atomic local outbox contract;
- client UUID generation;
- documented acknowledgement, retry, tombstone, and conflict rules.

Lot 0 does **not** require:
- a complete expense feature;
- full offline expense UX;
- reconnect-to-Supabase end-to-end synchronization;
- conflict-resolution UI.

## 2. Local write invariant
Every syncable mutation follows this rule:

> The local entity mutation and its outbox row are committed in the same SQLite transaction.

Never write the entity, commit, and enqueue later.

## 3. Local SQLite queue shape
Recommended contract:

```sql
create table sync_queue (
  mutation_id text primary key,
  user_id text not null,
  entity_type text not null,
  entity_id text not null,
  operation text not null check (operation in ('create','update','soft_delete')),
  payload_json text not null,
  base_revision integer,
  target_revision integer not null,
  state text not null default 'pending'
    check (state in ('pending','in_flight','blocked_conflict','failed_permanent')),
  attempts integer not null default 0,
  next_retry_at text,
  last_error_code text,
  last_error_message text,
  created_at text not null,
  updated_at text not null
);
```

Dates are UTC ISO-8601 strings in SQLite.

## 4. IDs
All syncable domain entities use client-generated UUID v4 IDs.

The server schema does not generate IDs for accounts, user categories, transactions, budgets, recurring templates, savings goals, or goal contributions.

## 5. Mutation IDs
`mutation_id` identifies one local intent and is different from `entity_id`.

## 6. Revisions
Create:
- local row starts at revision 1;
- `base_revision = NULL`;
- `target_revision = 1`.

Update/soft delete:
- `base_revision = N`;
- local row becomes `N + 1`;
- `target_revision = N + 1`.

The server rejects revision jumps/stale attempts.

## 7. Create acknowledgement
A create is acknowledged only when the returned server row has the same entity ID, owner, and target revision.

If the network fails after commit and a retry hits duplicate-key:
1. fetch by ID;
2. verify owner;
3. verify revision and intended state;
4. acknowledge if equivalent;
5. otherwise block as conflict.

Never create a replacement row to recover a retry.

## 8. Update acknowledgement
Logical predicate:

```text
id = entity_id
AND user_id = authenticated user
AND revision = base_revision
```

Success returns the row at `target_revision`.

Stale financial updates are not last-write-wins.

### Lost acknowledgement after UPDATE / soft delete

The server may commit revision `N + 1` while the response is lost. A retry with
base revision `N` may then affect zero rows or return `23514` with the stable
`RELIO revision conflict` prefix. This is not a transient `40001` retry signal.

Before classifying that retry as a conflict:
1. Fetch the entity by ID under the authenticated owner's RLS context, including tombstones.
2. Verify the returned ID and owner match the queued mutation.
3. If the server revision equals `target_revision` **and** its canonical payload
   equals the intended post-mutation state, acknowledge the queued mutation.
4. Otherwise mark it `blocked_conflict`; retain the payload and stop later
   mutations for that entity. A failed fetch remains unacknowledged and follows
   the network retry policy.

Canonical equivalence compares persisted, client-controlled domain fields and
`deleted_at` (including nulls, normalized UTC timestamps, UUIDs, and exact integer
money). Ignore server-generated `updated_at` and transport/queue metadata. Do not
compare raw JSON key order, use floating-point money comparisons, acknowledge on
revision alone, or increment the revision just to get a retry accepted. Capture
the intended canonical state in the queue so later local edits cannot change
the comparison. Full synchronization implementation remains Lot 5.

## 9. Transfer atomicity
A transfer is one `transactions` row, one local mutation, and one sync operation. Never split it into independent debit/credit server rows.

## 10. Soft deletion
Mobile deletion sets `deleted_at` and increments revision. The tombstone remains syncable.

For `transactions`, the same mutation also erases the content: `title`, `merchant`, `note` and
`payment_method` become null, `amount_minor` becomes 1 and `occurred_at` becomes 1970-01-01 (both
are required). `kind`, currency, account and category links stay unchanged, because changing them
would trigger link validation and fail on an archived account. What remains is a marker that lets
other devices apply the deletion; it is removed with the account.

## 11. Retry policy
Auto-retry network/timeouts/5xx using exponential backoff with jitter.

Do not blindly retry validation, ownership, constraint, or revision-conflict failures.

## 12. Single-flight
Only one queue drain loop per signed-in user/device may run at once.

## 13. Ordering
Preserve order for the same entity. MVP may process globally FIFO for simplicity.

## 14. Permanent failures
Unrecoverable mutations become `failed_permanent` and keep their payload/error for diagnosis. Financial data is never discarded because sync failed.

## 15. Conflicts
Stale financial updates become `blocked_conflict`. Later mutations for that entity wait until resolution.

## 16. Pull synchronization
Full pull is Lot 5. Use RLS, include tombstones, and use a deterministic cursor such as `(updated_at, id)` rather than timestamp alone.

## 17. Local schema versioning
Use SQLite `PRAGMA user_version`. EAS Update must never ship code requiring a local schema migration that is absent from the bundle.

## 18. Logout/account switching
MVP uses one active local-user context. Stop sync and clear user-scoped local data/queue on logout so the next account cannot see the previous user's cache.

## 19. Observability
Never log tokens, full notes, or full financial payloads in production. Prefer mutation ID, entity ID/type, revision, and generic error code.

## 20. Lot 0 acceptance
Lot 0 sync foundation is complete when SQLite opens, schema versioning works, `sync_queue` persists, UUID generation is tested, and the contract is committed. Full cloud sync is not a Lot 0 gate.
