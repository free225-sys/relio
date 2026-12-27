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
import { budgetOverview, budgetStatus, copyPreviousBudgets, deleteBudget, monthInsight, saveBudget, spendingTrend } from '@/data/budgets';
import { analyse, axisLabels, lastMonths, periodRange, series } from '@/data/analytics';
import { addContribution, createGoal, deleteContribution, getGoal, listContributions, listGoals, monthlyEffort } from '@/data/goals';
import { confirmDue, createRecurring, dueRecurring, listRecurring, monthlyTotals, nextDue, skipDue } from '@/data/recurring';
import { createCategory, deleteCategory, listAllCategories, updateCategory } from '@/data/categories';
import { toCsv } from '@/data/export';
import { listNotifications, markAllRead, pickForPush, refreshNotifications, setNotificationPref, unreadCount } from '@/data/notify';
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
  const tables: Record<string, Map<string, Record<string, unknown>>> = { accounts: new Map(), categories: new Map(), transactions: new Map(), budgets: new Map(), savings_goals: new Map(), goal_contributions: new Map(), recurring_templates: new Map() };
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

describe('suppression d’une transaction', () => {
  const SECRET = { title: 'Clinique', merchant: 'Dr Kouassi', note: 'Analyses' };

  it('efface le contenu sur le téléphone, sur le serveur et sur l’autre appareil', async () => {
    const phone = await freshDb();
    const { api, tables } = fakeServer();
    const wave = await createAccount(phone, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 50000 }, id);
    const t = await createTransaction(phone, USER, { kind: 'expense', amount_minor: 32500, source_account_id: wave.id, category_id: ALIMENTATION, ...SECRET }, id);
    await drainQueue(phone, api);
    const other = await freshDb();
    await pullChanges(other, api);
    expect(await totalBalance(other)).toBe(17500);

    await deleteTransaction(phone, t.id, id);
    expect(await drainQueue(phone, api)).toEqual({ sent: 1, retried: 0, conflicts: 0, failed: 0 });
    await pullChanges(other, api);

    const erased = { title: null, merchant: null, note: null, payment_method: null, amount_minor: 1, occurred_at: '1970-01-01T00:00:00.000Z' };
    expect(tables.transactions!.get(t.id)).toMatchObject({ ...erased, revision: 2, source_account_id: wave.id, category_id: ALIMENTATION });
    for (const db of [phone, other]) {
      expect(await db.first('select * from transactions where id = ?', [t.id])).toMatchObject(erased);
      expect(await listTransactions(db)).toHaveLength(0);
      expect(await totalBalance(db)).toBe(50000);
      expect((await db.all('select payload_json from sync_queue'))).toHaveLength(0);
    }
  });

  it('acquitte une suppression dont la réponse s’est perdue', async () => {
    const db = await freshDb();
    const { api } = fakeServer();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const t = await createTransaction(db, USER, { kind: 'expense', amount_minor: 900, source_account_id: wave.id, category_id: ALIMENTATION, ...SECRET }, id);
    await drainQueue(db, api);
    await deleteTransaction(db, t.id, id);
    const lossy: RemoteApi = {
      ...api,
      update: async (...args) => {
        await api.update(...args);
        return { data: null, error: { network: true, message: 'Network request failed' } };
      },
    };
    expect((await drainQueue(db, lossy, () => 0)).retried).toBe(1);
    expect(await drainQueue(db, api, () => Date.parse('2030-01-01T00:00:00Z'))).toEqual({ sent: 1, retried: 0, conflicts: 0, failed: 0 });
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

  it('ne dit « dépassé » qu’au-delà de la limite', () => {
    expect(budgetStatus(10000, 10000, 75)).toEqual({ pct: 100, status: 'attention' });
    expect(budgetStatus(10000, 10000, 100)).toEqual({ pct: 100, status: 'attention' });
    expect(budgetStatus(9960, 10000, 75)).toEqual({ pct: 100, status: 'attention' }); // 99,6 % arrondi à 100
    expect(budgetStatus(10001, 10000, 75)).toEqual({ pct: 100, status: 'depasse' });
    expect(budgetStatus(7400, 10000, 75).status).toBe('ok');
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

describe('objectifs d’épargne', () => {
  it('suit versements et retraits sans toucher aux soldes', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 100000 }, id);
    const moto = await createGoal(db, USER, { name: 'Moto', target: 600000, targetDate: '2027-06-30', alreadySaved: 100000 }, id);
    await addContribution(db, USER, moto.id, { amount: 50000 }, id);
    await addContribution(db, USER, moto.id, { amount: -20000, note: 'Réparation' }, id);
    const g = await getGoal(db, moto.id, new Date(2026, 11, 6));
    expect(g).toMatchObject({ saved: 130000, remaining: 470000, pct: 22, reached: false });
    expect(g!.monthly).toBe(78400); // 470 000 sur 6 mois, arrondi à la centaine
    expect(await listContributions(db, moto.id)).toHaveLength(3);
    expect((await listAccounts(db)).find((a) => a.id === wave.id)!.balance_minor).toBe(100000);
    await expect(addContribution(db, USER, moto.id, { amount: -200000 }, id)).rejects.toBeInstanceOf(DomainError);
  });

  it('marque l’objectif atteint et protège l’épargne', async () => {
    const db = await freshDb();
    const g = await createGoal(db, USER, { name: 'Fonds d’urgence', target: 50000 }, id);
    const c = await addContribution(db, USER, g.id, { amount: 50000 }, id);
    await addContribution(db, USER, g.id, { amount: -10000 }, id);
    await expect(deleteContribution(db, c.id, id)).rejects.toBeInstanceOf(DomainError);
    await addContribution(db, USER, g.id, { amount: 10000 }, id);
    expect((await listGoals(db))[0]).toMatchObject({ reached: true, monthly: null });
    expect(monthlyEffort(100000, null)).toBeNull();
  });

  it('synchronise objectif et retraits (montant négatif accepté par 0002)', async () => {
    const db = await freshDb();
    const { api, tables } = fakeServer();
    const g = await createGoal(db, USER, { name: 'Moto', target: 600000, alreadySaved: 30000 }, id);
    await addContribution(db, USER, g.id, { amount: -5000 }, id);
    expect(await drainQueue(db, api)).toEqual({ sent: 3, retried: 0, conflicts: 0, failed: 0 });
    expect([...tables.goal_contributions!.values()].map((c) => c.amount_minor).sort()).toEqual([-5000, 30000]);
    const phone = await freshDb();
    await pullChanges(phone, api);
    expect((await listGoals(phone))[0]).toMatchObject({ name: 'Moto', saved: 25000 });
  });
});

describe('paiements récurrents', () => {
  it('calcule l’échéance suivante en gardant le jour', () => {
    expect(new Date(nextDue(new Date(2026, 0, 15, 9).toISOString(), 'monthly')).getDate()).toBe(15);
    const feb = new Date(nextDue(new Date(2026, 0, 31, 9).toISOString(), 'monthly'));
    expect([feb.getMonth(), feb.getDate()]).toEqual([1, 28]);
    expect(new Date(nextDue(new Date(2026, 11, 6, 9).toISOString(), 'weekly')).getDate()).toBe(13);
    expect(new Date(nextDue(new Date(2026, 11, 6, 9).toISOString(), 'yearly')).getFullYear()).toBe(2027);
  });

  it('propose l’échéance et ne crée la transaction qu’à la confirmation', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 300000 }, id);
    const LOGEMENT = '10000000-0000-4000-8000-000000000003';
    const loyer = await createRecurring(
      db, USER,
      { kind: 'expense', amount: 150000, accountId: wave.id, categoryId: LOGEMENT, title: 'Loyer', frequency: 'monthly', firstDue: new Date(2026, 11, 5, 9).toISOString() },
      id,
    );
    await createRecurring(
      db, USER,
      { kind: 'expense', amount: 6000, accountId: wave.id, categoryId: LOGEMENT, title: 'Ménage', frequency: 'weekly', firstDue: new Date(2026, 11, 20, 9).toISOString() },
      id,
    );
    const now = new Date(2026, 11, 6, 12);
    expect((await dueRecurring(db, now)).map((r) => r.title)).toEqual(['Loyer']);
    expect(await listTransactions(db)).toHaveLength(0); // rien de créé seul
    expect(monthlyTotals(await listRecurring(db))).toEqual({ expense: 176000, income: 0 });

    const t = await confirmDue(db, loyer.id, id, 140000);
    expect(t).toMatchObject({ kind: 'expense', amount_minor: 140000, source_account_id: wave.id, merchant: 'Loyer' });
    expect(await totalBalance(db)).toBe(160000);
    expect(await dueRecurring(db, now)).toHaveLength(0);
    const next = (await listRecurring(db)).find((r) => r.id === loyer.id)!;
    expect(new Date(next.next_due_at).getMonth()).toBe(0);
    await skipDue(db, loyer.id, id);
    expect(new Date((await listRecurring(db)).find((r) => r.id === loyer.id)!.next_due_at).getMonth()).toBe(1);
    await expect(
      createRecurring(db, USER, { kind: 'income', amount: 1, accountId: wave.id, categoryId: LOGEMENT, title: 'X', frequency: 'monthly', firstDue: now.toISOString() }, id),
    ).rejects.toBeInstanceOf(DomainError);
  });
});

describe('analyse', () => {
  const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).toISOString();

  it('calcule indicateurs, comparaison, répartition et séries', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const add = (kind: 'expense' | 'income', amount: number, cat: string, when: string) =>
      createTransaction(db, USER, { kind, amount_minor: amount, category_id: cat, source_account_id: kind === 'expense' ? wave.id : null, destination_account_id: kind === 'income' ? wave.id : null, occurred_at: when }, id);
    await add('income', 400000, SALAIRE, at(2026, 11, 1));
    await add('expense', 30000, ALIMENTATION, at(2026, 11, 2));
    await add('expense', 70000, TRANSPORT, at(2026, 11, 5));
    await add('expense', 50000, ALIMENTATION, at(2026, 10, 20)); // dans les 30 jours précédents
    const now = new Date(2026, 11, 6, 18);

    const a = await analyse(db, '7j', now);
    expect(a).toMatchObject({ spent: 100000, income: 400000, net: 300000, savingsRate: 75, avgPerDay: 14286 });
    expect(a.topCategory).toMatchObject({ name: 'Transport', pct: 70 });
    expect(a.biggest).toMatchObject({ amount_minor: 70000 });

    const m = await analyse(db, '30j', now);
    expect(m.spent).toBe(150000);
    expect(periodRange('3m', now).from.getMonth()).toBe(9);
    expect(await series(db, '7j', now)).toHaveLength(7);
    expect((await series(db, '6m', now)).map((b) => b.label)).toEqual(['juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']);
    expect((await lastMonths(db, 4, now)).at(-1)).toEqual({ label: 'déc.', expense: 100000, income: 400000 });
  });

  it('espace les étiquettes de l’axe sans perdre de barre', () => {
    const labels = (n: number) => Array.from({ length: n }, (_, i) => String(i));
    expect(axisLabels([])).toEqual([]);
    expect(axisLabels(labels(7))).toHaveLength(7);
    expect(axisLabels(labels(13)).map((l) => l.span)).toEqual([2, 2, 2, 2, 2, 3]);
    for (let n = 1; n <= 31; n++) {
      const axis = axisLabels(labels(n));
      expect(axis.length).toBeLessThanOrEqual(7);
      expect(axis.reduce((s, l) => s + l.span, 0)).toBe(n);
    }
  });

  it('compare à la période précédente de même longueur', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const spend = (amount: number, when: string) => createTransaction(db, USER, { kind: 'expense', amount_minor: amount, category_id: ALIMENTATION, source_account_id: wave.id, occurred_at: when }, id);
    await spend(20000, at(2026, 10, 25)); // 7 jours précédents : 23 nov.–29 nov.
    await spend(18000, at(2026, 11, 3));
    expect((await analyse(db, '7j', new Date(2026, 11, 6, 18))).changePct).toBe(-10);
  });
});

describe('notifications calculées', () => {
  it('crée chaque alerte une seule fois et respecte les réglages', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const now = new Date(2026, 11, 9, 10); // mercredi
    await saveBudget(db, USER, { categoryId: ALIMENTATION, year: 2026, month: 11, limit: 10000, threshold: 75 }, id);
    await createTransaction(db, USER, { kind: 'expense', amount_minor: 8000, source_account_id: wave.id, category_id: ALIMENTATION, occurred_at: new Date(2026, 11, 8, 12).toISOString() }, id);
    const g = await createGoal(db, USER, { name: 'Moto', target: 100000, alreadySaved: 60000 }, id);

    const first = await refreshNotifications(db, id, now);
    expect(first.map((n) => n.title).sort()).toEqual(['Budget Alimentation à 80 %', '« Moto » : la moitié du chemin']);
    expect(await refreshNotifications(db, id, now)).toHaveLength(0); // pas de doublon

    await createTransaction(db, USER, { kind: 'expense', amount_minor: 3000, source_account_id: wave.id, category_id: ALIMENTATION, occurred_at: now.toISOString() }, id);
    await setNotificationPref(db, 'goal', false);
    await addContribution(db, USER, g.id, { amount: 40000 }, id);
    expect((await refreshNotifications(db, id, now)).map((n) => n.title)).toEqual(['Budget Alimentation dépassé']);
    expect(await unreadCount(db)).toBe(3);
    await markAllRead(db);
    expect(await unreadCount(db)).toBe(0);
    expect(await listNotifications(db)).toHaveLength(3);
  });

  it('plafonne les notifications Android à 3 par jour, hors heures calmes', async () => {
    const db = await freshDb();
    const mk = async (n: number) => {
      for (let i = 0; i < n; i++) await createGoal(db, USER, { name: `But ${i}-${Math.random()}`, target: 1000, alreadySaved: 1000 }, id);
    };
    await mk(4);
    const day = new Date(2026, 11, 9, 10);
    const fresh = await refreshNotifications(db, id, day);
    expect(fresh).toHaveLength(4);
    expect(await pickForPush(db, fresh, day)).toHaveLength(3);
    await mk(1);
    expect(await pickForPush(db, await refreshNotifications(db, id, day), day)).toHaveLength(0);
    await mk(1);
    expect(await pickForPush(db, await refreshNotifications(db, id, new Date(2026, 11, 10, 22)), new Date(2026, 11, 10, 22))).toHaveLength(0);
  });

  it('signale une semaine plus chargée à partir du mercredi', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    const spend = (amount: number, d: Date) => createTransaction(db, USER, { kind: 'expense', amount_minor: amount, source_account_id: wave.id, category_id: TRANSPORT, occurred_at: d.toISOString() }, id);
    await spend(10000, new Date(2026, 11, 1, 12)); // mardi précédent
    await spend(20000, new Date(2026, 11, 8, 12)); // mardi
    expect(await refreshNotifications(db, id, new Date(2026, 11, 8, 18))).toHaveLength(0); // mardi : trop tôt
    expect((await refreshNotifications(db, id, new Date(2026, 11, 9, 18))).map((n) => n.type)).toEqual(['trend']);
  });
});

describe('export et catégories', () => {
  it('produit un CSV lisible par Excel en français', async () => {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    await createTransaction(db, USER, { kind: 'expense', amount_minor: 4500, source_account_id: wave.id, category_id: ALIMENTATION, merchant: 'Chez "Tantie"; Cocody', occurred_at: new Date(2026, 11, 6, 9).toISOString() }, id);
    const csv = toCsv(await listTransactions(db));
    expect(csv.startsWith('\uFEFFDate;Type;Montant (FCFA)')).toBe(true);
    expect(csv).toContain('06/12/2026;Dépense;-4500;Alimentation;Wave;;;"Chez ""Tantie""; Cocody";');
  });

  it('gère les catégories personnelles sans toucher aux catégories par défaut', async () => {
    const db = await freshDb();
    const { api, tables } = fakeServer();
    const tontine = await createCategory(db, USER, { name: 'Tontine', kind: 'expense', iconKey: 'repeat' }, id);
    await expect(createCategory(db, USER, { name: 'tontine', kind: 'expense', iconKey: 'repeat' }, id)).rejects.toBeInstanceOf(DomainError);
    await expect(updateCategory(db, ALIMENTATION, { name: 'Nourriture' }, id)).rejects.toBeInstanceOf(DomainError);
    await updateCategory(db, tontine.id, { name: 'Tontine du quartier' }, id);
    await drainQueue(db, api);
    expect(tables.categories!.get(tontine.id)).toMatchObject({ name: 'Tontine du quartier', is_system: false, user_id: USER, revision: 2 });

    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 0 }, id);
    await createTransaction(db, USER, { kind: 'expense', amount_minor: 5000, source_account_id: wave.id, category_id: tontine.id }, id);
    await expect(deleteCategory(db, tontine.id, id)).rejects.toBeInstanceOf(DomainError);
    await updateCategory(db, tontine.id, { archived: true }, id);
    expect(await listCategories(db, 'expense')).toHaveLength(11); // archivée : plus proposée
    expect((await listAllCategories(db)).find((c) => c.id === tontine.id)).toMatchObject({ is_archived: 1, uses: 1 });
  });
});

/**
 * Lot 6 — jeu de test « septembre » inspiré du prototype : chaque chiffre affiché vient
 * d'un seul calcul, et les 4 incohérences relevées dans le prototype ne se reproduisent pas.
 */
describe('jeu de test : aucune des 4 incohérences du prototype', () => {
  const LOGEMENT = '10000000-0000-4000-8000-000000000003';
  const ABONNEMENTS = '10000000-0000-4000-8000-000000000009';
  const SHOPPING = '10000000-0000-4000-8000-000000000004';
  const day = (d: number, h = 12) => new Date(2026, 8, d, h).toISOString();

  async function september() {
    const db = await freshDb();
    const wave = await createAccount(db, USER, { name: 'Wave', account_type: 'mobile_money', opening_balance_minor: 412000 }, id);
    const banque = await createAccount(db, USER, { name: 'Banque', account_type: 'bank', opening_balance_minor: 900000 }, id);
    const cash = await createAccount(db, USER, { name: 'Espèces', account_type: 'cash', opening_balance_minor: 100000 }, id);
    const tx = (kind: 'expense' | 'income', amount: number, cat: string, acc: string, d: number) =>
      createTransaction(db, USER, { kind, amount_minor: amount, category_id: cat, source_account_id: kind === 'expense' ? acc : null, destination_account_id: kind === 'income' ? acc : null, occurred_at: day(d) }, id);
    await tx('income', 850000, SALAIRE, banque.id, 1);
    await tx('expense', 200000, LOGEMENT, banque.id, 2);
    await tx('expense', 32500, ALIMENTATION, wave.id, 3);
    await tx('expense', 27000, TRANSPORT, wave.id, 4);
    await tx('expense', 32500, TRANSPORT, cash.id, 6);
    await tx('expense', 45000, SHOPPING, wave.id, 9);
    await createTransaction(db, USER, { kind: 'transfer', amount_minor: 50000, source_account_id: banque.id, destination_account_id: wave.id, occurred_at: day(5) }, id);
    for (const [cat, limit] of [[ALIMENTATION, 200000], [TRANSPORT, 120000], [LOGEMENT, 300000], [SHOPPING, 60000], [ABONNEMENTS, 20000], ['10000000-0000-4000-8000-000000000005', 40000]] as const)
      await saveBudget(db, USER, { categoryId: cat, year: 2026, month: 8, limit, threshold: 75 }, id);
    return { db, wave, banque, cash };
  }

  it('1. budget global = somme des catégories, sauf plafond saisi', async () => {
    const { db } = await september();
    expect((await budgetOverview(db, 2026, 8)).global).toMatchObject({ explicit: false, limit: 740000 });
    await saveBudget(db, USER, { categoryId: null, year: 2026, month: 8, limit: 800000, threshold: 90 }, id);
    expect((await budgetOverview(db, 2026, 8)).global).toMatchObject({ explicit: true, limit: 800000 });
  });

  it('2. « Disponible » = total de Mes comptes, calculé à la main', async () => {
    const { db } = await september();
    // 412 000 + 900 000 + 100 000 + 850 000 − 200 000 − 32 500 − 27 000 − 32 500 − 45 000 ; transfert neutre
    const byHand = 412000 + 900000 + 100000 + 850000 - 200000 - 32500 - 27000 - 32500 - 45000;
    expect(await totalBalance(db)).toBe(byHand);
    expect((await listAccounts(db)).reduce((s, a) => s + a.balance_minor, 0)).toBe(byHand);
    const month = await periodTotals(db, new Date(2026, 8, 1).toISOString(), new Date(2026, 9, 1).toISOString());
    expect(month).toEqual({ income: 850000, expense: 337000 }); // le reste du mois s'affiche à part
  });

  it('3. l’alerte Transport reprend les transactions (59 500 sur 120 000, 50 %)', async () => {
    const { db } = await september();
    const line = (await budgetOverview(db, 2026, 8)).lines.find((l) => l.name === 'Transport')!;
    expect(line).toMatchObject({ spent: 59500, limit: 120000, pct: 50, status: 'ok' });
    await createTransaction(db, USER, { kind: 'expense', amount_minor: 32500, category_id: TRANSPORT, source_account_id: (await listAccounts(db))[0]!.id, occurred_at: day(10) }, id);
    const alerts = await refreshNotifications(db, id, new Date(2026, 8, 10, 18));
    const transport = alerts.find((n) => n.key.startsWith(`budget:${TRANSPORT}`))!;
    expect(transport.title).toBe('Budget Transport à 77 %');
    expect(transport.body).toMatch(/^Il reste 28.000.FCFA/); // 120 000 − 92 000
    expect((await analyse(db, '30j', new Date(2026, 8, 10, 18))).categories.find((c) => c.name === 'Transport')!.spent).toBe(92000);
  });

  it('4. Netflix débité le 7 septembre : prochaine échéance le 7 octobre', async () => {
    const { db, wave } = await september();
    const netflix = await createRecurring(db, USER, { kind: 'expense', amount: 5000, accountId: wave.id, categoryId: ABONNEMENTS, title: 'Netflix', frequency: 'monthly', firstDue: day(7, 9) }, id);
    await confirmDue(db, netflix.id, id);
    const next = new Date((await listRecurring(db)).find((r) => r.id === netflix.id)!.next_due_at);
    expect([next.getMonth(), next.getDate()]).toEqual([9, 7]);
  });
});
