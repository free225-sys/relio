import { randomUUID } from 'node:crypto';
import initSqlJs, { type Database } from 'sql.js';

import { LOCAL_SCHEMA_VERSION, migrate, type Db, type SqlValue } from '@/data/db';
import type { EntityType } from '@/data/model';
import {
  DomainError,
  createAccount,
  createTransaction,
  deleteAccount,
  deleteTransaction,
  duplicateTransaction,
  ensureLocalUser,
  listAccounts,
  listCategories,
  listTransactions,
  pendingCount,
  periodTotals,
  totalBalance,
  updateAccount,
  updateTransaction,
} from '@/data/repo';
import { budgetOverview, copyPreviousBudgets, deleteBudget, monthInsight, saveBudget, spendingTrend } from '@/data/budgets';
import { backoffMs, drainQueue, pullChanges, sameCanonical, type RemoteApi, type RemoteError } from '@/data/sync';

const ALIMENTATION = '10000000-0000-4000-8000-000000000001';
const TRANSPORT = '10000000-0000-4000-8000-000000000002';
const SALAIRE = '20000000-0000-4000-8000-000000000001';
const USER = 'aaaaaaaa-0000-4000-8000-000000000001';

let SQL: Awaited<ReturnType<typeof initSqlJs>>;
beforeAll(async () => {
  SQL = await initSqlJs();
});

/** Adaptateur sql.js : vraie base SQLite en mémoire. */
function sqljsDb(raw: Database): Db {
  const self: Db = {
    exec: async (sql) => void raw.exec(sql),
    run: async (sql, params: SqlValue[] = []) => void raw.run(sql, params),
    all: async <T,>(sql: string, params: SqlValue[] = []) => {
      const stmt = raw.prepare(sql);
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
    first: async <T,>(sql: string, params: SqlValue[] = []) => (await self.all<T>(sql, params))[0] ?? null,
    transaction: async (fn) => {
      raw.run('begin');
      try {
        await fn(self);
        raw.run('commit');
      } catch (e) {
        raw.run('rollback');
        throw e;
      }
    },
  };
  return self;
}

async function freshDb() {
  const db = sqljsDb(new SQL.Database());
  await migrate(db);
  await ensureLocalUser(db, USER);
  return db;
}

const id = () => randomUUID();

describe('base locale', () => {
  it('se migre jusqu’à la version courante et reste idempotente', async () => {
    const db = sqljsDb(new SQL.Database());
    expect(await migrate(db)).toBe(LOCAL_SCHEMA_VERSION);
    expect(await migrate(db)).toBe(LOCAL_SCHEMA_VERSION);
  });

  it('contient les 17 catégories système, identiques au serveur', async () => {
    const db = await freshDb();
    expect(await listCategories(db, 'expense')).toHaveLength(11);
    expect(await listCategories(db, 'income')).toHaveLength(6);
  });

  it('efface les données d’un autre utilisateur', async () => {
    const db = await freshDb();
    await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 1000 }, id);
    await ensureLocalUser(db, 'bbbbbbbb-0000-4000-8000-000000000002');
    expect(await listAccounts(db)).toHaveLength(0);
    expect((await pendingCount(db)).pending).toBe(0);
    expect(await listCategories(db)).toHaveLength(17);
  });
});

describe('écritures et soldes', () => {
  it('écrit l’entité et sa ligne d’envoi ensemble', async () => {
    const db = await freshDb();
    const a = await createAccount(db, USER, { name: 'Espèces', account_type: 'cash', opening_balance_minor: 85000 }, id);
    const q = await db.all<{ entity_id: string; operation: string; base_revision: number | null; target_revision: number }>('select * from sync_queue');
    expect(q).toEqual([expect.objectContaining({ entity_id: a.id, operation: 'create', base_revision: null, target_revision: 1 })]);
  });

  it('calcule les soldes : transferts neutres, dépenses et revenus', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 345000 }, id);
    const cash = await createAccount(db, USER, { name: 'Espèces', account_type: 'cash', opening_balance_minor: 85000 }, id);
    await createTransaction(db, USER, { kind: 'expense', amount_minor: 32500, source_account_id: wave.id, category_id: ALIMENTATION }, id);
    await createTransaction(db, USER, { kind: 'income', amount_minor: 400000, destination_account_id: wave.id, category_id: SALAIRE }, id);
    await createTransaction(db, USER, { kind: 'transfer', amount_minor: 50000, source_account_id: wave.id, destination_account_id: cash.id }, id);

    const balances = Object.fromEntries((await listAccounts(db)).map((a) => [a.name, a.balance_minor]));
    expect(balances).toEqual({ Wave: 345000 - 32500 + 400000 - 50000, Espèces: 85000 + 50000 });
    expect(await totalBalance(db)).toBe(345000 + 85000 - 32500 + 400000);

    const totals = await periodTotals(db, '2000-01-01T00:00:00.000Z', '2100-01-01T00:00:00.000Z');
    expect(totals).toEqual({ income: 400000, expense: 32500 });
  });

  it('refuse les formes interdites par le serveur', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    await expect(createTransaction(db, USER, { kind: 'expense', amount_minor: 100, source_account_id: wave.id }, id)).rejects.toThrow(DomainError);
    await expect(createTransaction(db, USER, { kind: 'transfer', amount_minor: 100, source_account_id: wave.id, destination_account_id: wave.id }, id)).rejects.toThrow('Choisissez deux comptes différents.');
    await expect(createTransaction(db, USER, { kind: 'expense', amount_minor: 10.5, source_account_id: wave.id, category_id: ALIMENTATION }, id)).rejects.toThrow('Le montant doit être un entier positif.');
    expect((await pendingCount(db)).pending).toBe(1); // seule la création du compte
  });

  it('avance la révision de un et met en file chaque modification', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const t = await createTransaction(db, USER, { kind: 'expense', amount_minor: 1000, source_account_id: wave.id, category_id: ALIMENTATION }, id);
    const t2 = await updateTransaction(db, t.id, { amount_minor: 1500, note: 'Marché' }, id);
    expect(t2.revision).toBe(2);
    const t3 = await deleteTransaction(db, t.id, id);
    expect(t3.revision).toBe(3);
    expect(t3.deleted_at).not.toBeNull();
    const q = await db.all<{ operation: string; base_revision: number | null; target_revision: number }>(
      'select operation, base_revision, target_revision from sync_queue where entity_id = ? order by rowid',
      [t.id],
    );
    expect(q).toEqual([
      { operation: 'create', base_revision: null, target_revision: 1 },
      { operation: 'update', base_revision: 1, target_revision: 2 },
      { operation: 'soft_delete', base_revision: 2, target_revision: 3 },
    ]);
    expect(await listTransactions(db)).toHaveLength(0);
  });

  it('fige le solde initial après le premier mouvement et protège un compte utilisé', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    await updateAccount(db, wave.id, { opening_balance_minor: 5000 }, id);
    await createTransaction(db, USER, { kind: 'expense', amount_minor: 1000, source_account_id: wave.id, category_id: ALIMENTATION }, id);
    await expect(updateAccount(db, wave.id, { opening_balance_minor: 9000 }, id)).rejects.toThrow(DomainError);
    await expect(deleteAccount(db, wave.id, id)).rejects.toThrow('archivez-le');
    const archived = await updateAccount(db, wave.id, { is_archived: 1 }, id);
    expect(archived.is_archived).toBe(1);
    expect(await listAccounts(db)).toHaveLength(0);
  });

  it('recherche et filtre les transactions, et duplique', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const t = await createTransaction(db, USER, { kind: 'expense', amount_minor: 4500, source_account_id: wave.id, category_id: ALIMENTATION, title: 'Carrefour' }, id);
    await createTransaction(db, USER, { kind: 'income', amount_minor: 850000, destination_account_id: wave.id, category_id: SALAIRE }, id);
    expect(await listTransactions(db, { search: 'carre' })).toHaveLength(1);
    expect(await listTransactions(db, { search: 'aliment' })).toHaveLength(1);
    expect(await listTransactions(db, { kind: 'income' })).toHaveLength(1);
    const copy = await duplicateTransaction(db, t.id, id);
    expect(copy.id).not.toBe(t.id);
    expect(copy.amount_minor).toBe(4500);
    expect(await listTransactions(db, { accountId: wave.id })).toHaveLength(3);
  });
});

/** Serveur simulé : mêmes règles que la migration 0001 (révision +1, clé unique). */
function fakeServer(opts: { failNext?: RemoteError; loseAckOnce?: boolean } = {}) {
  const tables: Record<string, Map<string, Record<string, unknown>>> = { accounts: new Map(), categories: new Map(), transactions: new Map(), budgets: new Map() };
  let clock = 0;
  let failNext = opts.failNext;
  let loseAck = opts.loseAckOnce ?? false;
  const stamp = () => new Date(Date.UTC(2026, 11, 6, 12, 0, clock++)).toISOString();
  const api: RemoteApi = {
    async insert(table, payload) {
      if (failNext) {
        const error = failNext;
        failNext = undefined;
        return { data: null, error };
      }
      const t = tables[table]!;
      if (t.has(String(payload.id))) return { data: null, error: { code: '23505', message: 'duplicate key' } };
      if (payload.revision !== 1) return { data: null, error: { code: '23514', message: 'RELIO initial revision must be 1' } };
      const row = { ...payload, created_at: stamp(), updated_at: stamp() };
      t.set(String(payload.id), row);
      if (loseAck) {
        loseAck = false;
        return { data: null, error: { network: true, message: 'Network request failed' } };
      }
      return { data: row, error: null };
    },
    async update(table, rowId, base, payload) {
      const t = tables[table]!;
      const cur = t.get(rowId);
      if (!cur || cur.revision !== base) return { data: [], error: null };
      if (payload.revision !== base + 1) return { data: null, error: { code: '23514', message: 'RELIO revision conflict on public.x' } };
      const row = { ...cur, ...payload, updated_at: stamp() };
      t.set(rowId, row);
      return { data: [row], error: null };
    },
    async fetch(table, rowId) {
      return { data: tables[table]!.get(rowId) ?? null, error: null };
    },
    async pull(table: EntityType, after, limit) {
      const rows = [...tables[table]!.values()]
        .sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)) || String(a.id).localeCompare(String(b.id)))
        .filter((r) => !after || String(r.updated_at) > after.updatedAt || (r.updated_at === after.updatedAt && String(r.id) > after.id));
      return { data: rows.slice(0, limit), error: null };
    },
  };
  return { api, tables };
}

describe('synchronisation', () => {
  it('envoie la file dans l’ordre et la vide', async () => {
    const db = await freshDb();
    const { api, tables } = fakeServer();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 1000 }, id);
    const t = await createTransaction(db, USER, { kind: 'expense', amount_minor: 500, source_account_id: wave.id, category_id: ALIMENTATION }, id);
    await updateTransaction(db, t.id, { amount_minor: 700 }, id);
    const report = await drainQueue(db, api);
    expect(report).toEqual({ sent: 3, retried: 0, conflicts: 0, failed: 0 });
    expect(tables.transactions!.get(t.id)).toMatchObject({ amount_minor: 700, revision: 2 });
    expect(tables.accounts!.get(wave.id)).toMatchObject({ is_archived: false });
    expect(await pendingCount(db)).toEqual({ pending: 0, blocked: 0 });
  });

  it('garde la saisie hors ligne et la renvoie plus tard', async () => {
    const db = await freshDb();
    const { api } = fakeServer({ failNext: { network: true, message: 'Network request failed' } });
    await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const first = await drainQueue(db, api, () => Date.parse('2026-12-06T12:00:00Z'));
    expect(first.retried).toBe(1);
    expect((await pendingCount(db)).pending).toBe(1);
    const tooSoon = await drainQueue(db, api, () => Date.parse('2026-12-06T12:00:00Z'));
    expect(tooSoon.sent).toBe(0);
    const later = await drainQueue(db, api, () => Date.parse('2026-12-06T13:00:00Z'));
    expect(later.sent).toBe(1);
  });

  it('acquitte une création dont la réponse s’est perdue, sans doublon', async () => {
    const db = await freshDb();
    const { api, tables } = fakeServer({ loseAckOnce: true });
    await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    await drainQueue(db, api, () => 0);
    expect(tables.accounts!.size).toBe(1);
    const retry = await drainQueue(db, api, () => Date.parse('2030-01-01T00:00:00Z'));
    expect(retry).toEqual({ sent: 1, retried: 0, conflicts: 0, failed: 0 });
    expect(tables.accounts!.size).toBe(1);
  });

  it('bloque une modification en conflit sans écraser le serveur', async () => {
    const db = await freshDb();
    const { api, tables } = fakeServer();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    await drainQueue(db, api);
    // Un autre appareil a modifié le compte entre-temps.
    tables.accounts!.set(wave.id, { ...tables.accounts!.get(wave.id)!, name: 'Wave Pro', revision: 2 });
    await updateAccount(db, wave.id, { name: 'Wave perso' }, id);
    const report = await drainQueue(db, api);
    expect(report.conflicts).toBe(1);
    expect(tables.accounts!.get(wave.id)!.name).toBe('Wave Pro');
    expect(await pendingCount(db)).toEqual({ pending: 0, blocked: 1 });
  });

  it('ne relance pas une erreur de validation', async () => {
    const db = await freshDb();
    const { api } = fakeServer({ failNext: { code: '42501', message: 'permission denied', status: 403 } });
    await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const report = await drainQueue(db, api);
    expect(report.failed).toBe(1);
    expect(await pendingCount(db)).toEqual({ pending: 0, blocked: 1 });
  });

  it('récupère les données d’un autre appareil sans écraser les envois en attente', async () => {
    const source = await freshDb();
    const { api } = fakeServer();
    const wave = await createAccount(source, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 2000 }, id);
    await createTransaction(source, USER, { kind: 'expense', amount_minor: 500, source_account_id: wave.id, category_id: ALIMENTATION }, id);
    await drainQueue(source, api);

    const phone = await freshDb();
    expect(await pullChanges(phone, api)).toBe(2);
    expect(await totalBalance(phone)).toBe(1500);
    expect(await pullChanges(phone, api)).toBe(0); // curseur conservé
  });

  it('compare l’état voulu et la ligne serveur sans tenir compte des formats', () => {
    expect(
      sameCanonical(
        'accounts',
        { id: 'a', user_id: 'u', name: 'Wave', account_type: 'cash', provider: null, currency_code: 'XOF', opening_balance_minor: 1000, is_archived: false, sort_order: 0, revision: 2, deleted_at: null },
        { id: 'a', user_id: 'u', name: 'Wave', account_type: 'cash', provider: null, currency_code: 'XOF', opening_balance_minor: '1000', is_archived: false, sort_order: 0, revision: 2, deleted_at: null, updated_at: 'x' },
      ),
    ).toBe(true);
  });

  it('espace les relances de façon exponentielle', () => {
    expect(backoffMs(1, () => 1)).toBe(2000);
    expect(backoffMs(3, () => 1)).toBe(8000);
    expect(backoffMs(30, () => 1)).toBe(15 * 60 * 1000);
    expect(backoffMs(1, () => 0)).toBe(1000);
  });
});

describe('budgets et accueil', () => {
  const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).toISOString();

  async function setup() {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 500000 }, id);
    const cash = await createAccount(db, USER, { name: 'Espèces', account_type: 'cash', opening_balance_minor: 0 }, id);
    const spend = (amount: number, category: string, when: string) =>
      createTransaction(db, USER, { kind: 'expense', amount_minor: amount, source_account_id: wave.id, category_id: category, occurred_at: when }, id);
    return { db, wave, cash, spend };
  }

  it('calcule dépensé, pourcentage et statut ; exclut transferts et suppressions', async () => {
    const { db, wave, cash, spend } = await setup();
    await saveBudget(db, USER, { categoryId: ALIMENTATION, year: 2026, month: 11, limit: 10000, threshold: 75 }, id);
    await saveBudget(db, USER, { categoryId: TRANSPORT, year: 2026, month: 11, limit: 5000, threshold: 90 }, id);
    await spend(8000, ALIMENTATION, at(2026, 11, 3));
    const gone = await spend(4000, ALIMENTATION, at(2026, 11, 4));
    await deleteTransaction(db, gone.id, id);
    await spend(6000, TRANSPORT, at(2026, 11, 5));
    await spend(9000, ALIMENTATION, at(2026, 10, 20)); // mois précédent
    await createTransaction(db, USER, { kind: 'transfer', amount_minor: 20000, source_account_id: wave.id, destination_account_id: cash.id, occurred_at: at(2026, 11, 5) }, id);

    const o = await budgetOverview(db, 2026, 11);
    expect(o.lines.map((l) => [l.name, l.spent, l.pct, l.status])).toEqual([
      ['Transport', 6000, 120, 'depasse'],
      ['Alimentation', 8000, 80, 'attention'],
    ]);
    expect(o.global).toMatchObject({ explicit: false, limit: 15000, spent: 14000, pct: 93 });
    expect(o.alerts).toBe(2);
    expect(await monthInsight(db, 2026, 11)).toContain('Transport est dépassé');
  });

  it('met à jour le budget existant au lieu d’en créer un second, et refuse un revenu', async () => {
    const { db } = await setup();
    const a = await saveBudget(db, USER, { categoryId: ALIMENTATION, year: 2026, month: 11, limit: 10000, threshold: 75 }, id);
    const b = await saveBudget(db, USER, { categoryId: ALIMENTATION, year: 2026, month: 11, limit: 12000, threshold: 50 }, id);
    expect(b.id).toBe(a.id);
    expect(b.revision).toBe(2);
    expect(JSON.parse(b.alert_thresholds)).toEqual([50, 100]);
    await expect(saveBudget(db, USER, { categoryId: SALAIRE, year: 2026, month: 11, limit: 1000, threshold: 75 }, id)).rejects.toBeInstanceOf(DomainError);
    await expect(saveBudget(db, USER, { categoryId: null, year: 2026, month: 11, limit: 0, threshold: 75 }, id)).rejects.toBeInstanceOf(DomainError);
  });

  it('prend le plafond global saisi en priorité et recopie le mois précédent', async () => {
    const { db } = await setup();
    await saveBudget(db, USER, { categoryId: ALIMENTATION, year: 2026, month: 10, limit: 10000, threshold: 75 }, id);
    await saveBudget(db, USER, { categoryId: null, year: 2026, month: 10, limit: 200000, threshold: 90 }, id);
    expect((await budgetOverview(db, 2026, 11)).previousMonthHasBudgets).toBe(true);
    expect(await copyPreviousBudgets(db, USER, 2026, 11, id)).toBe(2);
    expect(await copyPreviousBudgets(db, USER, 2026, 11, id)).toBe(0);
    const o = await budgetOverview(db, 2026, 11);
    expect(o.global).toMatchObject({ explicit: true, limit: 200000, threshold: 90 });
    await deleteBudget(db, o.global!.id!, id);
    expect((await budgetOverview(db, 2026, 11)).global).toMatchObject({ explicit: false, limit: 10000 });
  });

  it('compare au mois précédent à date équivalente', async () => {
    const { db, spend } = await setup();
    await spend(10000, ALIMENTATION, at(2026, 10, 3));
    await spend(50000, ALIMENTATION, at(2026, 10, 25)); // après le 6 : hors comparaison
    await spend(15000, ALIMENTATION, at(2026, 11, 2));
    const now = new Date(2026, 11, 6, 18);
    expect(await spendingTrend(db, 2026, 11, now)).toEqual({ current: 15000, previous: 10000, changePct: 50 });
    expect(await monthInsight(db, 2026, 11, now)).toBe('Vos dépenses Alimentation sont 50 % plus élevées qu’à la même date le mois dernier.');
  });

  it('synchronise les budgets avec les seuils en tableau', async () => {
    const { db } = await setup();
    const { api, tables } = fakeServer();
    const b = await saveBudget(db, USER, { categoryId: ALIMENTATION, year: 2026, month: 11, limit: 10000, threshold: 75 }, id);
    await drainQueue(db, api);
    expect(tables.budgets!.get(b.id)).toMatchObject({ alert_thresholds: [75, 100], month_start: '2026-12-01', category_id: ALIMENTATION });

    const phone = await freshDb();
    await pullChanges(phone, api);
    expect((await budgetOverview(phone, 2026, 11)).lines[0]).toMatchObject({ limit: 10000, threshold: 75 });
  });
});
