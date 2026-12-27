import { spendingByCategory, type CategorySpend } from '@/data/budgets';
import type { Db } from '@/data/db';
import { savedInPeriod } from '@/data/goals';
import { periodTotals, type TransactionRow } from '@/data/repo';

/**
 * Écran Analyse : tout est calculé sur la base locale.
 * Comparaison (règle 9) : la période précédente de même longueur, arrêtée au même point.
 */

export type Period = '7j' | '30j' | '3m' | '6m' | '1a';

export const PERIODS: { key: Period; label: string; long: string }[] = [
  { key: '7j', label: '7 j', long: 'les 7 jours précédents' },
  { key: '30j', label: '30 j', long: 'les 30 jours précédents' },
  { key: '3m', label: '3 mois', long: 'les 3 mois précédents' },
  { key: '6m', label: '6 mois', long: 'les 6 mois précédents' },
  { key: '1a', label: '1 an', long: 'l’année précédente' },
];

const DAY = 86_400_000;

function shiftMonths(d: Date, n: number): Date {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes());
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d.getDate(), last));
  return t;
}

/** Bornes [from, to) de la période et de la période précédente comparable. */
export function periodRange(period: Period, now: Date = new Date()) {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const days = period === '7j' ? 7 : period === '30j' ? 30 : 0;
  if (days) {
    const from = new Date(tomorrow.getTime() - days * DAY);
    const prevFrom = new Date(from.getTime() - days * DAY);
    return { from, to: tomorrow, prevFrom, prevTo: from };
  }
  const months = period === '3m' ? 3 : period === '6m' ? 6 : 12;
  const from = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  return { from, to: tomorrow, prevFrom: shiftMonths(from, -months), prevTo: shiftMonths(tomorrow, -months) };
}

export type Bucket = { label: string; expense: number; income: number };

const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

async function bucketTotals(db: Db, from: Date, to: Date, label: string): Promise<Bucket> {
  const t = await periodTotals(db, from.toISOString(), to.toISOString());
  return { label, expense: t.expense, income: t.income };
}

/** Série pour le graphique de tendance : jours (7 j, 30 j), semaines (3 mois) ou mois. */
export async function series(db: Db, period: Period, now: Date = new Date()): Promise<Bucket[]> {
  const { from, to } = periodRange(period, now);
  const out: Bucket[] = [];
  if (period === '7j' || period === '30j') {
    for (let t = from.getTime(); t < to.getTime(); t += DAY) {
      const d = new Date(t);
      out.push(await bucketTotals(db, d, new Date(t + DAY), period === '7j' ? ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][d.getDay()]! : String(d.getDate())));
    }
  } else if (period === '3m') {
    for (let t = from.getTime(); t < to.getTime(); t += 7 * DAY) {
      const d = new Date(t);
      out.push(await bucketTotals(db, d, new Date(Math.min(t + 7 * DAY, to.getTime())), `${d.getDate()}/${d.getMonth() + 1}`));
    }
  } else {
    for (let d = from; d < to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      out.push(await bucketTotals(db, d, new Date(d.getFullYear(), d.getMonth() + 1, 1), MONTHS_SHORT[d.getMonth()]!));
    }
  }
  return out;
}

/**
 * Étiquettes de l'axe : au plus `max`, chacune sur la largeur de plusieurs barres pour ne pas
 * être tronquée. Les dernières barres, trop peu nombreuses pour une étiquette, élargissent la précédente.
 */
export function axisLabels(labels: string[], max = 7): { label: string; span: number }[] {
  const every = Math.max(1, Math.ceil(labels.length / max));
  const out: { label: string; span: number }[] = [];
  for (let i = 0; i < labels.length; i += every) {
    const span = Math.min(every, labels.length - i);
    const last = out[out.length - 1];
    if (last && span < every) last.span += span;
    else out.push({ label: labels[i]!, span });
  }
  return out;
}

/** Revenus et dépenses des 4 derniers mois calendaires (mois en cours compris). */
export async function lastMonths(db: Db, count = 4, now: Date = new Date()): Promise<Bucket[]> {
  const out: Bucket[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(await bucketTotals(db, d, new Date(d.getFullYear(), d.getMonth() + 1, 1), MONTHS_SHORT[d.getMonth()]!));
  }
  return out;
}

export type Analysis = {
  spent: number;
  income: number;
  net: number;
  /** Part des revenus non dépensée, en %, ou null sans revenu. */
  savingsRate: number | null;
  avgPerDay: number;
  previousSpent: number;
  changePct: number | null;
  categories: CategorySpend[];
  topCategory: (CategorySpend & { pct: number }) | null;
  biggest: TransactionRow | null;
  goalsSaved: number;
};

export async function analyse(db: Db, period: Period, now: Date = new Date()): Promise<Analysis> {
  const r = periodRange(period, now);
  const [from, to] = [r.from.toISOString(), r.to.toISOString()];
  const cur = await periodTotals(db, from, to);
  const prev = await periodTotals(db, r.prevFrom.toISOString(), r.prevTo.toISOString());
  const categories = await spendingByCategory(db, from, to);
  const biggest = await db.first<TransactionRow>(
    `select t.*, c.name as category_name, c.icon_key as category_icon, s.name as source_name, null as destination_name
     from transactions t left join categories c on c.id = t.category_id left join accounts s on s.id = t.source_account_id
     where t.deleted_at is null and t.kind = 'expense' and t.occurred_at >= ? and t.occurred_at < ?
     order by t.amount_minor desc, t.occurred_at desc limit 1`,
    [from, to],
  );
  const days = Math.max(1, Math.round((r.to.getTime() - r.from.getTime()) / DAY));
  const top = categories[0];
  return {
    spent: cur.expense,
    income: cur.income,
    net: cur.income - cur.expense,
    savingsRate: cur.income > 0 ? Math.round(((cur.income - cur.expense) / cur.income) * 100) : null,
    avgPerDay: Math.round(cur.expense / days),
    previousSpent: prev.expense,
    changePct: prev.expense > 0 ? Math.round(((cur.expense - prev.expense) / prev.expense) * 100) : null,
    categories,
    topCategory: top && cur.expense > 0 ? { ...top, pct: Math.round((top.spent / cur.expense) * 100) } : null,
    biggest,
    goalsSaved: await savedInPeriod(db, from, to),
  };
}
