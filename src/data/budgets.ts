import { nowIso, type Db } from '@/data/db';
import type { Budget } from '@/data/model';
import { DomainError, canonicalPayload, type NewId } from '@/data/repo';
import { formatMoney } from '@/lib/format';

/**
 * Budgets mensuels et calculs de l'accueil.
 * Règles du document de revue : période = mois calendaire ; budget global = somme des budgets
 * par catégorie sauf plafond global saisi ; transferts exclus ; comparaisons à date équivalente.
 */

export const THRESHOLD_CHOICES = [50, 75, 90, 100] as const;
export const DEFAULT_THRESHOLD = 75;

export function monthStart(year: number, month: number): string {
  const d = new Date(year, month, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

/** Bornes ISO du mois en heure locale, pour filtrer `occurred_at`. */
export function monthBounds(year: number, month: number) {
  return { from: new Date(year, month, 1).toISOString(), to: new Date(year, month + 1, 1).toISOString() };
}

/** Seuil d'alerte choisi (le premier sous 100 %), stocké avec 100 % pour l'alerte « dépassé ». */
export function thresholdsFor(threshold: number): number[] {
  return [...new Set([threshold, 100])].sort((a, b) => a - b);
}

export function alertThreshold(b: Pick<Budget, 'alert_thresholds'>): number {
  try {
    const list = JSON.parse(b.alert_thresholds) as number[];
    return list.find((t) => t < 100) ?? 100;
  } catch {
    return DEFAULT_THRESHOLD;
  }
}

export type BudgetStatus = 'ok' | 'attention' | 'depasse';

export function budgetStatus(spent: number, limit: number, threshold: number): { pct: number; status: BudgetStatus } {
  const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  // « Dépassé » compare les montants : un budget consommé à 100 % pile n'est pas dépassé.
  const status: BudgetStatus = limit > 0 && spent > limit ? 'depasse' : pct >= threshold ? 'attention' : 'ok';
  return { pct, status };
}

async function enqueueBudget(tx: Db, newId: NewId, op: 'create' | 'update' | 'soft_delete', b: Budget, base: number | null) {
  const now = nowIso();
  await tx.run(
    `insert into sync_queue (mutation_id, user_id, entity_type, entity_id, operation, payload_json, base_revision, target_revision, state, attempts, created_at, updated_at)
     values (?, ?, 'budgets', ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`,
    [newId(), b.user_id, b.id, op, JSON.stringify(canonicalPayload('budgets', b)), base, b.revision, now, now],
  );
}

export type BudgetInput = { categoryId: string | null; year: number; month: number; limit: number; threshold: number };

/** Crée le budget de la catégorie pour le mois, ou met à jour celui qui existe. */
export async function saveBudget(db: Db, userId: string, input: BudgetInput, newId: NewId): Promise<Budget> {
  if (!Number.isSafeInteger(input.limit) || input.limit <= 0) throw new DomainError('Le montant du budget doit être positif.');
  if (input.categoryId) {
    const cat = await db.first<{ category_kind: string }>('select category_kind from categories where id = ? and deleted_at is null', [input.categoryId]);
    if (cat?.category_kind !== 'expense') throw new DomainError('Un budget porte sur une catégorie de dépense.');
  }
  const month = monthStart(input.year, input.month);
  const thresholds = JSON.stringify(thresholdsFor(input.threshold));
  let saved!: Budget;
  await db.transaction(async (tx) => {
    const existing = await tx.first<Budget>(
      `select * from budgets where deleted_at is null and month_start = ? and ${input.categoryId ? 'category_id = ?' : 'category_id is null'}`,
      input.categoryId ? [month, input.categoryId] : [month],
    );
    const now = nowIso();
    if (existing) {
      saved = { ...existing, limit_minor: input.limit, alert_thresholds: thresholds, revision: existing.revision + 1, client_updated_at: now, updated_at: now };
      await tx.run('update budgets set limit_minor = ?, alert_thresholds = ?, revision = ?, client_updated_at = ?, updated_at = ? where id = ?', [
        saved.limit_minor, saved.alert_thresholds, saved.revision, now, now, saved.id,
      ]);
      await enqueueBudget(tx, newId, 'update', saved, existing.revision);
    } else {
      saved = {
        id: newId(), user_id: userId, category_id: input.categoryId, month_start: month, limit_minor: input.limit, currency_code: 'XOF',
        alert_thresholds: thresholds, revision: 1, client_updated_at: now, created_at: now, updated_at: now, deleted_at: null,
      };
      const cols = Object.keys(saved);
      await tx.run(`insert into budgets (${cols.join(', ')}) values (${cols.map(() => '?').join(', ')})`, cols.map((c) => saved[c as keyof Budget]));
      await enqueueBudget(tx, newId, 'create', saved, null);
    }
  });
  return saved;
}

export async function deleteBudget(db: Db, id: string, newId: NewId): Promise<void> {
  await db.transaction(async (tx) => {
    const b = await tx.first<Budget>('select * from budgets where id = ? and deleted_at is null', [id]);
    if (!b) return;
    const now = nowIso();
    const next = { ...b, deleted_at: now, revision: b.revision + 1, client_updated_at: now, updated_at: now };
    await tx.run('update budgets set deleted_at = ?, revision = ?, client_updated_at = ?, updated_at = ? where id = ?', [now, next.revision, now, now, id]);
    await enqueueBudget(tx, newId, 'soft_delete', next, b.revision);
  });
}

/** Recopie les budgets du mois précédent qui n'existent pas encore ce mois-ci. */
export async function copyPreviousBudgets(db: Db, userId: string, year: number, month: number, newId: NewId): Promise<number> {
  const prev = await db.all<Budget>('select * from budgets where deleted_at is null and month_start = ?', [monthStart(year, month - 1)]);
  const current = await db.all<Budget>('select * from budgets where deleted_at is null and month_start = ?', [monthStart(year, month)]);
  const taken = new Set(current.map((b) => b.category_id ?? 'global'));
  let n = 0;
  for (const b of prev) {
    if (taken.has(b.category_id ?? 'global')) continue;
    await saveBudget(db, userId, { categoryId: b.category_id, year, month, limit: b.limit_minor, threshold: alertThreshold(b) }, newId);
    n++;
  }
  return n;
}

export type CategorySpend = { category_id: string; name: string; icon_key: string; spent: number };

/** Dépenses par catégorie sur une période, de la plus forte à la plus faible. */
export async function spendingByCategory(db: Db, from: string, to: string): Promise<CategorySpend[]> {
  return db.all<CategorySpend>(
    `select c.id as category_id, c.name, c.icon_key, sum(t.amount_minor) as spent
     from transactions t join categories c on c.id = t.category_id
     where t.deleted_at is null and t.kind = 'expense' and t.occurred_at >= ? and t.occurred_at < ?
     group by c.id order by spent desc`,
    [from, to],
  );
}

export type BudgetLine = {
  id: string;
  category_id: string;
  name: string;
  icon_key: string;
  limit: number;
  spent: number;
  pct: number;
  threshold: number;
  status: BudgetStatus;
};

export type BudgetOverview = {
  lines: BudgetLine[];
  global: { id: string | null; explicit: boolean; limit: number; spent: number; pct: number; threshold: number; status: BudgetStatus } | null;
  /** Budgets ayant atteint leur seuil d'alerte ou dépassés. */
  alerts: number;
  previousMonthHasBudgets: boolean;
};

export async function budgetOverview(db: Db, year: number, month: number): Promise<BudgetOverview> {
  const { from, to } = monthBounds(year, month);
  const budgets = await db.all<Budget & { name: string | null; icon_key: string | null }>(
    `select b.*, c.name, c.icon_key from budgets b left join categories c on c.id = b.category_id
     where b.deleted_at is null and b.month_start = ?`,
    [monthStart(year, month)],
  );
  const spend = new Map((await spendingByCategory(db, from, to)).map((s) => [s.category_id, s.spent]));
  const totalSpent = [...spend.values()].reduce((a, b) => a + b, 0);

  const lines: BudgetLine[] = budgets
    .filter((b) => b.category_id)
    .map((b) => {
      const spent = spend.get(b.category_id!) ?? 0;
      const threshold = alertThreshold(b);
      return { id: b.id, category_id: b.category_id!, name: b.name ?? 'Catégorie', icon_key: b.icon_key ?? '', limit: b.limit_minor, spent, threshold, ...budgetStatus(spent, b.limit_minor, threshold) };
    })
    .sort((a, b) => b.pct - a.pct);

  const explicit = budgets.find((b) => !b.category_id);
  const limit = explicit ? explicit.limit_minor : lines.reduce((s, l) => s + l.limit, 0);
  const threshold = explicit ? alertThreshold(explicit) : DEFAULT_THRESHOLD;
  const global = limit > 0 ? { id: explicit?.id ?? null, explicit: !!explicit, limit, spent: totalSpent, threshold, ...budgetStatus(totalSpent, limit, threshold) } : null;

  const prev = await db.first<{ n: number }>('select count(*) as n from budgets where deleted_at is null and month_start = ?', [monthStart(year, month - 1)]);
  const alerts = lines.filter((l) => l.status !== 'ok').length + (global?.explicit && global.status !== 'ok' ? 1 : 0);
  return { lines, global, alerts, previousMonthHasBudgets: (prev?.n ?? 0) > 0 };
}

/**
 * Dépenses du mois comparées au mois précédent à la même date (règle 9) :
 * du 1er au jour J de chaque mois. Renvoie null si le mois précédent est vide.
 */
export async function spendingTrend(db: Db, year: number, month: number, now: Date = new Date()): Promise<{ current: number; previous: number; changePct: number | null }> {
  const isCurrent = now.getFullYear() === year && now.getMonth() === month;
  const day = isCurrent ? now.getDate() : new Date(year, month + 1, 0).getDate();
  const curFrom = new Date(year, month, 1).toISOString();
  const curTo = new Date(year, month, day + 1).toISOString();
  const prevDays = new Date(year, month, 0).getDate();
  const prevFrom = new Date(year, month - 1, 1).toISOString();
  const prevTo = new Date(year, month - 1, Math.min(day, prevDays) + 1).toISOString();
  const sum = async (a: string, b: string) =>
    (await db.first<{ s: number | null }>(`select sum(amount_minor) as s from transactions where deleted_at is null and kind = 'expense' and occurred_at >= ? and occurred_at < ?`, [a, b]))?.s ?? 0;
  const current = await sum(curFrom, curTo);
  const previous = await sum(prevFrom, prevTo);
  return { current, previous, changePct: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null };
}

/** Conseil du mois, calculé : budget en alerte, sinon plus forte hausse d'une catégorie. */
export async function monthInsight(db: Db, year: number, month: number, now: Date = new Date()): Promise<string | null> {
  const overview = await budgetOverview(db, year, month);
  const over = overview.lines.find((l) => l.status === 'depasse');
  if (over) return `Le budget ${over.name} est dépassé (${over.pct} %).`;
  const warn = overview.lines.find((l) => l.status === 'attention');
  if (warn) return `Le budget ${warn.name} est à ${warn.pct} % : il reste ${formatMoney(Math.max(0, warn.limit - warn.spent))}.`;

  const isCurrent = now.getFullYear() === year && now.getMonth() === month;
  const day = isCurrent ? now.getDate() : new Date(year, month + 1, 0).getDate();
  const cur = await spendingByCategory(db, new Date(year, month, 1).toISOString(), new Date(year, month, day + 1).toISOString());
  const prev = new Map(
    (await spendingByCategory(db, new Date(year, month - 1, 1).toISOString(), new Date(year, month - 1, Math.min(day, new Date(year, month, 0).getDate()) + 1).toISOString())).map((c) => [c.category_id, c.spent]),
  );
  let best: { name: string; pct: number } | null = null;
  for (const c of cur) {
    const p = prev.get(c.category_id) ?? 0;
    if (p <= 0) continue;
    const pct = Math.round(((c.spent - p) / p) * 100);
    if (pct >= 10 && (!best || pct > best.pct)) best = { name: c.name, pct };
  }
  if (best) return `Vos dépenses ${best.name} sont ${best.pct} % plus élevées qu’à la même date le mois dernier.`;
  if (cur[0]) return `${cur[0].name} est votre première catégorie de dépenses ce mois-ci.`;
  return null;
}

/** Budgets actifs du mois (catégorie vide = global). */
export async function listBudgets(db: Db, year: number, month: number): Promise<Budget[]> {
  return db.all<Budget>('select * from budgets where deleted_at is null and month_start = ?', [monthStart(year, month)]);
}
