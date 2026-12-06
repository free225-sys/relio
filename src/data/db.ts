/**
 * Accès à la base locale SQLite. Une interface minimale, implémentée par expo-sqlite
 * sur le téléphone et par sql.js dans les tests, pour tester la vraie logique SQL.
 */
export type SqlValue = string | number | null;

export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** Exécute `fn` dans une transaction exclusive : tout ou rien. */
  transaction(fn: (tx: Db) => Promise<void>): Promise<void>;
}

/** Version du schéma local (PRAGMA user_version). À incrémenter avec chaque migration. */
export const LOCAL_SCHEMA_VERSION = 2;

/** Migrations locales, dans l'ordre. L'index + 1 est la version atteinte. */
export const LOCAL_MIGRATIONS: string[] = [
  `
  create table if not exists meta (key text primary key, value text not null);

  create table if not exists accounts (
    id text primary key,
    user_id text not null,
    name text not null,
    account_type text not null check (account_type in ('cash','mobile_money','bank','card','other')),
    provider text,
    currency_code text not null default 'XOF',
    opening_balance_minor integer not null default 0,
    is_archived integer not null default 0,
    sort_order integer not null default 0,
    revision integer not null default 1,
    client_updated_at text,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table if not exists categories (
    id text primary key,
    user_id text,
    name text not null,
    category_kind text not null check (category_kind in ('expense','income')),
    icon_key text not null,
    is_system integer not null default 0,
    is_archived integer not null default 0,
    sort_order integer not null default 0,
    revision integer not null default 1,
    client_updated_at text,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table if not exists transactions (
    id text primary key,
    user_id text not null,
    kind text not null check (kind in ('expense','income','transfer')),
    amount_minor integer not null check (amount_minor > 0),
    currency_code text not null default 'XOF',
    source_account_id text,
    destination_account_id text,
    category_id text,
    title text,
    merchant text,
    note text,
    payment_method text,
    occurred_at text not null,
    revision integer not null default 1,
    client_updated_at text,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );
  create index if not exists transactions_date_idx on transactions(occurred_at desc);

  create table if not exists sync_queue (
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
  create index if not exists sync_queue_order_idx on sync_queue(created_at);
  `,
  // v2 — lot 3 : budgets mensuels (catégorie vide = budget global).
  `
  create table if not exists budgets (
    id text primary key,
    user_id text not null,
    category_id text,
    month_start text not null,
    limit_minor integer not null check (limit_minor > 0),
    currency_code text not null default 'XOF',
    alert_thresholds text not null default '[50,75,90,100]',
    revision integer not null default 1,
    client_updated_at text,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );
  create index if not exists budgets_month_idx on budgets(month_start);
  `,
];

export async function migrate(db: Db): Promise<number> {
  const row = await db.first<{ user_version: number }>('pragma user_version');
  let version = row?.user_version ?? 0;
  while (version < LOCAL_MIGRATIONS.length) {
    const sql = LOCAL_MIGRATIONS[version]!;
    const next = version + 1;
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.exec(`pragma user_version = ${next}`);
    });
    version = next;
  }
  return version;
}

export const nowIso = () => new Date().toISOString();
