import { nowIso, type Db } from '@/data/db';
import type { GoalContribution, SavingsGoal } from '@/data/model';
import { DomainError, createRow, mutate, type NewId } from '@/data/repo';

/**
 * Objectifs d'épargne. Décision du 2026-12-06 : un versement est un simple suivi,
 * il ne déplace pas d'argent entre les comptes. Un retrait est un mouvement négatif.
 */

export type NewGoal = { name: string; target: number; targetDate?: string | null; iconKey?: string | null; alreadySaved?: number };

function assertTarget(target: number) {
  if (!Number.isSafeInteger(target) || target <= 0) throw new DomainError('Le montant cible doit être positif.');
}

/** Crée l'objectif et, s'il y a lieu, le versement « déjà épargné ». */
export async function createGoal(db: Db, userId: string, input: NewGoal, newId: NewId): Promise<SavingsGoal> {
  const name = input.name.trim();
  if (!name) throw new DomainError('Donnez un nom à l’objectif.');
  assertTarget(input.target);
  const saved = input.alreadySaved ?? 0;
  if (!Number.isSafeInteger(saved) || saved < 0) throw new DomainError('Montant déjà épargné invalide.');
  const now = nowIso();
  const goal: SavingsGoal = {
    id: newId(),
    user_id: userId,
    name,
    target_minor: input.target,
    currency_code: 'XOF',
    target_date: input.targetDate ?? null,
    icon_key: input.iconKey ?? null,
    linked_account_id: null,
    is_completed: 0,
    revision: 1,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  await createRow(db, newId, 'savings_goals', goal);
  if (saved > 0) await addContribution(db, userId, goal.id, { amount: saved, note: 'Déjà épargné' }, newId);
  return goal;
}

export type GoalPatch = Partial<Pick<SavingsGoal, 'name' | 'target_minor' | 'target_date' | 'icon_key' | 'is_completed'>>;

export async function updateGoal(db: Db, id: string, patch: GoalPatch, newId: NewId): Promise<SavingsGoal> {
  if (patch.name !== undefined && !patch.name.trim()) throw new DomainError('Donnez un nom à l’objectif.');
  if (patch.target_minor !== undefined) assertTarget(patch.target_minor);
  return mutate<SavingsGoal>(db, 'savings_goals', id, () => ({ ...patch, ...(patch.name ? { name: patch.name.trim() } : {}) }), 'update', newId);
}

export async function deleteGoal(db: Db, id: string, newId: NewId): Promise<void> {
  await mutate<SavingsGoal>(db, 'savings_goals', id, () => ({ deleted_at: nowIso() }), 'soft_delete', newId);
}

export async function goalSaved(db: Db, goalId: string): Promise<number> {
  const row = await db.first<{ s: number | null }>('select sum(amount_minor) as s from goal_contributions where deleted_at is null and goal_id = ?', [goalId]);
  return row?.s ?? 0;
}

/** Versement (montant positif) ou retrait (négatif). Un retrait ne peut pas dépasser l'épargne. */
export async function addContribution(
  db: Db,
  userId: string,
  goalId: string,
  input: { amount: number; note?: string | null; at?: string },
  newId: NewId,
): Promise<GoalContribution> {
  if (!Number.isSafeInteger(input.amount) || input.amount === 0) throw new DomainError('Saisissez un montant.');
  const goal = await db.first<SavingsGoal>('select * from savings_goals where id = ? and deleted_at is null', [goalId]);
  if (!goal) throw new DomainError('Objectif introuvable.');
  if (input.amount < 0 && -input.amount > (await goalSaved(db, goalId))) throw new DomainError('Le retrait dépasse le montant épargné.');
  const now = nowIso();
  const c: GoalContribution = {
    id: newId(),
    user_id: userId,
    goal_id: goalId,
    amount_minor: input.amount,
    contributed_at: input.at ?? now,
    note: input.note?.trim() || null,
    linked_transaction_id: null,
    revision: 1,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  return createRow(db, newId, 'goal_contributions', c);
}

export async function deleteContribution(db: Db, id: string, newId: NewId): Promise<void> {
  const c = await db.first<GoalContribution>('select * from goal_contributions where id = ? and deleted_at is null', [id]);
  if (!c) return;
  // Supprimer un versement ne doit pas rendre l'épargne négative (retraits postérieurs).
  if (c.amount_minor > 0 && (await goalSaved(db, c.goal_id)) - c.amount_minor < 0)
    throw new DomainError('Supprimez d’abord les retraits qui dépendent de ce versement.');
  await mutate<GoalContribution>(db, 'goal_contributions', id, () => ({ deleted_at: nowIso() }), 'soft_delete', newId);
}

/** Nombre de mois entiers restants jusqu'à la date cible (au moins 1). */
export function monthsUntil(targetDate: string, now: Date = new Date()): number {
  const [y, m] = targetDate.split('-').map(Number) as [number, number];
  return Math.max(1, (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth()));
}

/** Effort mensuel suggéré, arrondi à la centaine supérieure ; null sans date cible ou si atteint. */
export function monthlyEffort(remaining: number, targetDate: string | null, now: Date = new Date()): number | null {
  if (!targetDate || remaining <= 0) return null;
  return Math.ceil(remaining / monthsUntil(targetDate, now) / 100) * 100;
}

export type GoalView = SavingsGoal & {
  saved: number;
  remaining: number;
  pct: number;
  reached: boolean;
  monthly: number | null;
  late: boolean;
};

function view(g: SavingsGoal & { saved: number | null }, now: Date): GoalView {
  const saved = g.saved ?? 0;
  const remaining = Math.max(0, g.target_minor - saved);
  const reached = saved >= g.target_minor || !!g.is_completed;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return {
    ...g,
    saved,
    remaining,
    pct: Math.min(100, Math.round((saved / g.target_minor) * 100)),
    reached,
    monthly: reached ? null : monthlyEffort(remaining, g.target_date, now),
    late: !reached && !!g.target_date && g.target_date < today,
  };
}

const GOAL_SELECT = `select g.*, (select sum(c.amount_minor) from goal_contributions c where c.goal_id = g.id and c.deleted_at is null) as saved
  from savings_goals g where g.deleted_at is null`;

export async function listGoals(db: Db, now: Date = new Date()): Promise<GoalView[]> {
  const rows = await db.all<SavingsGoal & { saved: number | null }>(`${GOAL_SELECT} order by g.created_at`);
  return rows.map((r) => view(r, now)).sort((a, b) => Number(a.reached) - Number(b.reached));
}

export async function getGoal(db: Db, id: string, now: Date = new Date()): Promise<GoalView | null> {
  const row = await db.first<SavingsGoal & { saved: number | null }>(`${GOAL_SELECT} and g.id = ?`, [id]);
  return row ? view(row, now) : null;
}

export async function listContributions(db: Db, goalId: string): Promise<GoalContribution[]> {
  return db.all<GoalContribution>('select * from goal_contributions where deleted_at is null and goal_id = ? order by contributed_at desc, created_at desc', [goalId]);
}

/** Épargne nette versée sur les objectifs pendant une période (versements − retraits). */
export async function savedInPeriod(db: Db, from: string, to: string): Promise<number> {
  const row = await db.first<{ s: number | null }>(
    `select sum(c.amount_minor) as s from goal_contributions c join savings_goals g on g.id = c.goal_id
     where c.deleted_at is null and g.deleted_at is null and c.contributed_at >= ? and c.contributed_at < ?`,
    [from, to],
  );
  return row?.s ?? 0;
}
