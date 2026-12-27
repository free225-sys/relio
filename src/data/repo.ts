import { nowIso, type Db, type SqlValue } from '@/data/db';
import {
  ARRAY_COLUMNS,
  BOOLEAN_COLUMNS,
  SYNC_COLUMNS,
  SYSTEM_CATEGORIES,
  type Account,
  type AccountType,
  type Category,
  type EntityType,
  type Transaction,
  type TransactionKind,
} from '@/data/model';

/**
 * Écritures locales. Règle du contrat de synchronisation (§2) : l'entité et sa ligne
 * d'envoi (`sync_queue`) sont écrites dans la même transaction SQLite.
 */

export type NewId = () => string;

export class DomainError extends Error {}

const META_USER = 'user_id';

/** Associe la base locale à l'utilisateur ; efface les données d'un autre compte (§18). */
export async function ensureLocalUser(db: Db, userId: string): Promise<void> {
  const row = await db.first<{ value: string }>('select value from meta where key = ?', [META_USER]);
  if (row?.value === userId) return;
  await db.transaction(async (tx) => {
    await wipeUserData(tx);
    await tx.run('insert or replace into meta(key, value) values (?, ?)', [META_USER, userId]);
  });
  await seedSystemCategories(db);
}

/** Efface toutes les données de l'utilisateur et la file d'envoi (déconnexion). */
export async function wipeUserData(db: Db): Promise<void> {
  await db.exec('delete from local_notifications; delete from goal_contributions; delete from savings_goals; delete from recurring_templates; delete from budgets; delete from transactions; delete from accounts; delete from categories; delete from sync_queue; delete from meta;');
}

export async function seedSystemCategories(db: Db): Promise<void> {
  const now = nowIso();
  await db.transaction(async (tx) => {
    for (const c of SYSTEM_CATEGORIES) {
      await tx.run(
        `insert or ignore into categories (id, user_id, name, category_kind, icon_key, is_system, is_archived, sort_order, revision, created_at, updated_at)
         values (?, null, ?, ?, ?, 1, 0, ?, 1, ?, ?)`,
        [c.id, c.name, c.kind, c.icon, c.order, now, now],
      );
    }
  });
}

/** Charge utile canonique envoyée au serveur : colonnes contrôlées par le client, booléens réels. */
export function canonicalPayload(entity: EntityType, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of SYNC_COLUMNS[entity]) {
    const v = row[col] ?? null;
    out[col] = BOOLEAN_COLUMNS.has(col) ? Boolean(v) : ARRAY_COLUMNS.has(col) && typeof v === 'string' ? JSON.parse(v) : v;
  }
  return out;
}

export async function enqueue(
  tx: Db,
  newId: NewId,
  entity: EntityType,
  operation: 'create' | 'update' | 'soft_delete',
  row: Record<string, unknown> & { id: string; user_id: string; revision: number },
  baseRevision: number | null,
) {
  const now = nowIso();
  await tx.run(
    `insert into sync_queue (mutation_id, user_id, entity_type, entity_id, operation, payload_json, base_revision, target_revision, state, attempts, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`,
    [newId(), row.user_id, entity, row.id, operation, JSON.stringify(canonicalPayload(entity, row)), baseRevision, row.revision, now, now],
  );
}

export function insertSql(table: string, row: Record<string, unknown>): [string, SqlValue[]] {
  const cols = Object.keys(row);
  return [
    `insert into ${table} (${cols.join(', ')}) values (${cols.map(() => '?').join(', ')})`,
    cols.map((c) => row[c] as SqlValue),
  ];
}

function updateSql(table: string, id: string, row: Record<string, unknown>): [string, SqlValue[]] {
  const cols = Object.keys(row).filter((c) => c !== 'id');
  return [`update ${table} set ${cols.map((c) => `${c} = ?`).join(', ')} where id = ?`, [...cols.map((c) => row[c] as SqlValue), id]];
}

function assertAmount(amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new DomainError('Le montant doit être un entier positif.');
}

// ── Comptes ────────────────────────────────────────────────────────────────

export type NewAccount = { name: string; account_type: AccountType; provider?: string | null; opening_balance_minor: number };

/** Crée une ligne et sa ligne d'envoi dans la même transaction. */
export async function createRow<T extends { id: string; user_id: string; revision: number }>(db: Db, newId: NewId, table: EntityType, row: T): Promise<T> {
  await db.transaction(async (tx) => {
    await tx.run(...insertSql(table, row));
    await enqueue(tx, newId, table, 'create', row, null);
  });
  return row;
}

export async function createAccount(db: Db, userId: string, input: NewAccount, newId: NewId): Promise<Account> {
  if (!input.name.trim()) throw new DomainError('Le nom du compte est obligatoire.');
  if (!Number.isSafeInteger(input.opening_balance_minor)) throw new DomainError('Solde initial invalide.');
  const now = nowIso();
  const count = await db.first<{ n: number }>('select count(*) as n from accounts where deleted_at is null');
  const account: Account = {
    id: newId(),
    user_id: userId,
    name: input.name.trim(),
    account_type: input.account_type,
    provider: input.provider ?? null,
    currency_code: 'XOF',
    opening_balance_minor: input.opening_balance_minor,
    is_archived: 0,
    sort_order: (count?.n ?? 0) * 10,
    revision: 1,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  await db.transaction(async (tx) => {
    await tx.run(...insertSql('accounts', account));
    await enqueue(tx, newId, 'accounts', 'create', account, null);
  });
  return account;
}

export async function mutate<T extends { id: string; user_id: string; revision: number }>(
  db: Db,
  table: EntityType,
  id: string,
  change: (current: T) => Partial<T>,
  operation: 'update' | 'soft_delete',
  newId: NewId,
): Promise<T> {
  let result!: T;
  await db.transaction(async (tx) => {
    const current = await tx.first<T>(`select * from ${table} where id = ?`, [id]);
    if (!current) throw new DomainError('Élément introuvable.');
    const now = nowIso();
    const next = { ...current, ...change(current), revision: current.revision + 1, client_updated_at: now, updated_at: now } as T;
    await tx.run(...updateSql(table, id, next as Record<string, unknown>));
    await enqueue(tx, newId, table, operation, next as T & Record<string, unknown>, current.revision);
    result = next;
  });
  return result;
}

export type AccountPatch = Partial<Pick<Account, 'name' | 'provider' | 'is_archived' | 'opening_balance_minor' | 'sort_order'>>;

export async function updateAccount(db: Db, id: string, patch: AccountPatch, newId: NewId): Promise<Account> {
  if (patch.opening_balance_minor !== undefined) {
    const used = await db.first<{ n: number }>(
      'select count(*) as n from transactions where (source_account_id = ? or destination_account_id = ?)',
      [id, id],
    );
    // Règle serveur : le solde initial est figé dès le premier mouvement.
    if ((used?.n ?? 0) > 0) throw new DomainError('Le solde initial ne peut plus changer : ce compte a déjà des mouvements.');
  }
  return mutate<Account>(db, 'accounts', id, () => patch, 'update', newId);
}

export async function deleteAccount(db: Db, id: string, newId: NewId): Promise<Account> {
  const used = await db.first<{ n: number }>(
    'select count(*) as n from transactions where deleted_at is null and (source_account_id = ? or destination_account_id = ?)',
    [id, id],
  );
  if ((used?.n ?? 0) > 0) throw new DomainError('Ce compte a des mouvements : archivez-le plutôt que de le supprimer.');
  return mutate<Account>(db, 'accounts', id, () => ({ deleted_at: nowIso() }), 'soft_delete', newId);
}

// ── Transactions ───────────────────────────────────────────────────────────

export type NewTransaction = {
  kind: TransactionKind;
  amount_minor: number;
  source_account_id?: string | null;
  destination_account_id?: string | null;
  category_id?: string | null;
  title?: string | null;
  merchant?: string | null;
  note?: string | null;
  occurred_at?: string;
};

/** Vérifie la forme imposée par le serveur (contrainte transactions_shape_ck). */
export function checkShape(t: Pick<Transaction, 'kind' | 'source_account_id' | 'destination_account_id' | 'category_id'>) {
  if (t.kind === 'expense' && (!t.source_account_id || t.destination_account_id))
    throw new DomainError('Une dépense sort d’un compte.');
  if (t.kind === 'income' && (t.source_account_id || !t.destination_account_id))
    throw new DomainError('Un revenu entre dans un compte.');
  if (t.kind === 'transfer') {
    if (!t.source_account_id || !t.destination_account_id) throw new DomainError('Un transfert relie deux comptes.');
    if (t.source_account_id === t.destination_account_id) throw new DomainError('Choisissez deux comptes différents.');
    if (t.category_id) throw new DomainError('Un transfert n’a pas de catégorie.');
  } else if (!t.category_id) throw new DomainError('Choisissez une catégorie.');
}

export async function createTransaction(db: Db, userId: string, input: NewTransaction, newId: NewId): Promise<Transaction> {
  const tx = buildTransaction(userId, input, newId);
  await db.transaction(async (t) => {
    await t.run(...insertSql('transactions', tx));
    await enqueue(t, newId, 'transactions', 'create', tx, null);
  });
  return tx;
}

/** Construit et vérifie une transaction, sans l'écrire (pour l'écrire avec d'autres lignes). */
export function buildTransaction(userId: string, input: NewTransaction, newId: NewId): Transaction {
  assertAmount(input.amount_minor);
  const now = nowIso();
  const tx: Transaction = {
    id: newId(),
    user_id: userId,
    kind: input.kind,
    amount_minor: input.amount_minor,
    currency_code: 'XOF',
    source_account_id: input.source_account_id ?? null,
    destination_account_id: input.destination_account_id ?? null,
    category_id: input.kind === 'transfer' ? null : (input.category_id ?? null),
    title: input.title?.trim() || null,
    merchant: input.merchant?.trim() || null,
    note: input.note?.trim() || null,
    payment_method: null,
    occurred_at: input.occurred_at ?? now,
    revision: 1,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  checkShape(tx);
  return tx;
}

export type TransactionPatch = Partial<
  Pick<Transaction, 'amount_minor' | 'source_account_id' | 'destination_account_id' | 'category_id' | 'title' | 'merchant' | 'note' | 'occurred_at'>
>;

export async function updateTransaction(db: Db, id: string, patch: TransactionPatch, newId: NewId): Promise<Transaction> {
  if (patch.amount_minor !== undefined) assertAmount(patch.amount_minor);
  return mutate<Transaction>(
    db,
    'transactions',
    id,
    (current) => {
      const next = { ...current, ...patch };
      checkShape(next);
      return patch;
    },
    'update',
    newId,
  );
}

/**
 * Contenu effacé à la suppression, sur le téléphone puis sur le serveur. Il ne reste qu'un
 * marqueur, nécessaire pour que les autres appareils suppriment aussi la transaction.
 * Montant et date sont obligatoires en base : ils reçoivent une valeur neutre. Type, compte et
 * catégorie ne changent pas, sinon le serveur les revaliderait et refuserait un compte archivé.
 */
const ERASED_TRANSACTION = {
  amount_minor: 1,
  title: null,
  merchant: null,
  note: null,
  payment_method: null,
  occurred_at: '1970-01-01T00:00:00.000Z',
} satisfies Partial<Transaction>;

export async function deleteTransaction(db: Db, id: string, newId: NewId): Promise<Transaction> {
  return mutate<Transaction>(db, 'transactions', id, () => ({ ...ERASED_TRANSACTION, deleted_at: nowIso() }), 'soft_delete', newId);
}

export async function duplicateTransaction(db: Db, id: string, newId: NewId): Promise<Transaction> {
  const t = await db.first<Transaction>('select * from transactions where id = ? and deleted_at is null', [id]);
  if (!t) throw new DomainError('Transaction introuvable.');
  return createTransaction(db, t.user_id, { ...t, occurred_at: nowIso() }, newId);
}

// ── Lectures ───────────────────────────────────────────────────────────────

export type AccountWithBalance = Account & { balance_minor: number };

/** Solde = solde initial + revenus − dépenses ± transferts (§3.2 de la fondation). */
export async function listAccounts(db: Db, { includeArchived = false } = {}): Promise<AccountWithBalance[]> {
  return db.all<AccountWithBalance>(
    `select a.*,
       a.opening_balance_minor
       + coalesce((select sum(t.amount_minor) from transactions t where t.deleted_at is null and t.destination_account_id = a.id), 0)
       - coalesce((select sum(t.amount_minor) from transactions t where t.deleted_at is null and t.source_account_id = a.id), 0)
       as balance_minor
     from accounts a
     where a.deleted_at is null ${includeArchived ? '' : 'and a.is_archived = 0'}
     order by a.sort_order, a.created_at`,
  );
}

export async function totalBalance(db: Db): Promise<number> {
  const accounts = await listAccounts(db);
  return accounts.reduce((sum, a) => sum + a.balance_minor, 0);
}

export async function listCategories(db: Db, kind?: 'expense' | 'income'): Promise<Category[]> {
  return db.all<Category>(
    `select * from categories where deleted_at is null and is_archived = 0 ${kind ? 'and category_kind = ?' : ''} order by is_system desc, sort_order, name`,
    kind ? [kind] : [],
  );
}

export type TransactionFilter = {
  from?: string;
  to?: string;
  kind?: TransactionKind;
  accountId?: string;
  categoryId?: string;
  search?: string;
  limit?: number;
  offset?: number;
};

export type TransactionRow = Transaction & {
  category_name: string | null;
  category_icon: string | null;
  source_name: string | null;
  destination_name: string | null;
};

export async function listTransactions(db: Db, f: TransactionFilter = {}): Promise<TransactionRow[]> {
  const where = ['t.deleted_at is null'];
  const params: SqlValue[] = [];
  const add = (clause: string, ...values: SqlValue[]) => {
    where.push(clause);
    params.push(...values);
  };
  if (f.from) add('t.occurred_at >= ?', f.from);
  if (f.to) add('t.occurred_at < ?', f.to);
  if (f.kind) add('t.kind = ?', f.kind);
  if (f.accountId) add('(t.source_account_id = ? or t.destination_account_id = ?)', f.accountId, f.accountId);
  if (f.categoryId) add('t.category_id = ?', f.categoryId);
  if (f.search?.trim()) {
    const q = `%${f.search.trim().toLowerCase()}%`;
    where.push('(lower(coalesce(t.title, \'\')) like ? or lower(coalesce(t.merchant, \'\')) like ? or lower(coalesce(t.note, \'\')) like ? or lower(coalesce(c.name, \'\')) like ?)');
    params.push(q, q, q, q);
  }
  params.push(f.limit ?? 200, f.offset ?? 0);
  return db.all<TransactionRow>(
    `select t.*, c.name as category_name, c.icon_key as category_icon, s.name as source_name, d.name as destination_name
     from transactions t
     left join categories c on c.id = t.category_id
     left join accounts s on s.id = t.source_account_id
     left join accounts d on d.id = t.destination_account_id
     where ${where.join(' and ')}
     order by t.occurred_at desc, t.created_at desc
     limit ? offset ?`,
    params,
  );
}

export async function getTransaction(db: Db, id: string): Promise<TransactionRow | null> {
  const rows = await db.all<TransactionRow>(
    `select t.*, c.name as category_name, c.icon_key as category_icon, s.name as source_name, d.name as destination_name
     from transactions t
     left join categories c on c.id = t.category_id
     left join accounts s on s.id = t.source_account_id
     left join accounts d on d.id = t.destination_account_id
     where t.id = ?`,
    [id],
  );
  return rows[0] ?? null;
}

/** Revenus et dépenses d'une période ; les transferts ne comptent dans aucun des deux. */
export async function periodTotals(db: Db, from: string, to: string): Promise<{ income: number; expense: number }> {
  const row = await db.first<{ income: number | null; expense: number | null }>(
    `select sum(case when kind = 'income' then amount_minor end) as income,
            sum(case when kind = 'expense' then amount_minor end) as expense
     from transactions where deleted_at is null and occurred_at >= ? and occurred_at < ?`,
    [from, to],
  );
  return { income: row?.income ?? 0, expense: row?.expense ?? 0 };
}

export async function pendingCount(db: Db): Promise<{ pending: number; blocked: number }> {
  const row = await db.first<{ pending: number; blocked: number }>(
    `select sum(case when state in ('pending','in_flight') then 1 else 0 end) as pending,
            sum(case when state in ('blocked_conflict','failed_permanent') then 1 else 0 end) as blocked
     from sync_queue`,
  );
  return { pending: row?.pending ?? 0, blocked: row?.blocked ?? 0 };
}
