import { nowIso, type Db } from '@/data/db';
import type { Frequency, RecurringTemplate, Transaction } from '@/data/model';
import { DomainError, buildTransaction, createRow, enqueue, insertSql, mutate, type NewId } from '@/data/repo';

/**
 * Paiements récurrents. Décision du 2026-12-06 : à l'échéance, rien n'est créé seul ;
 * l'appli propose la transaction et l'utilisateur la confirme (montant ajustable) ou la passe.
 */

export const FREQUENCY_LABEL: Record<Frequency, string> = { weekly: 'Chaque semaine', monthly: 'Chaque mois', yearly: 'Chaque année' };

/**
 * Échéance suivante. Le jour du mois est gardé quand il existe ; sinon on prend le dernier
 * jour du mois (31 janvier → 28 février, puis 28 mars : limite connue, le schéma ne garde pas le jour d'origine).
 */
export function nextDue(iso: string, frequency: Frequency, anchorDay?: number): string {
  const d = new Date(iso);
  if (frequency === 'weekly') {
    d.setDate(d.getDate() + 7);
    return d.toISOString();
  }
  const day = anchorDay ?? d.getDate();
  const months = frequency === 'monthly' ? 1 : 12;
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1, d.getHours(), d.getMinutes(), d.getSeconds());
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return target.toISOString();
}

/** Montant mensuel équivalent (52 semaines / 12 mois). */
export function monthlyEquivalent(amount: number, frequency: Frequency): number {
  return frequency === 'weekly' ? Math.round((amount * 52) / 12) : frequency === 'yearly' ? Math.round(amount / 12) : amount;
}

export type RecurringInput = {
  kind: 'expense' | 'income';
  amount: number;
  accountId: string;
  categoryId: string;
  title: string;
  frequency: Frequency;
  firstDue: string;
};

async function check(db: Db, input: Pick<RecurringInput, 'kind' | 'amount' | 'accountId' | 'categoryId' | 'title'>) {
  if (!input.title.trim()) throw new DomainError('Donnez un libellé (loyer, Canal+…).');
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new DomainError('Le montant doit être positif.');
  const cat = await db.first<{ category_kind: string }>('select category_kind from categories where id = ? and deleted_at is null', [input.categoryId]);
  if (cat?.category_kind !== input.kind) throw new DomainError('Choisissez une catégorie du bon type.');
  const acc = await db.first<{ n: number }>('select count(*) as n from accounts where id = ? and deleted_at is null and is_archived = 0', [input.accountId]);
  if (!acc?.n) throw new DomainError('Choisissez un compte actif.');
}

export async function createRecurring(db: Db, userId: string, input: RecurringInput, newId: NewId): Promise<RecurringTemplate> {
  await check(db, input);
  const now = nowIso();
  const r: RecurringTemplate = {
    id: newId(),
    user_id: userId,
    kind: input.kind,
    amount_minor: input.amount,
    currency_code: 'XOF',
    account_id: input.accountId,
    category_id: input.categoryId,
    title: input.title.trim(),
    frequency: input.frequency,
    next_due_at: input.firstDue,
    is_active: 1,
    revision: 1,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  return createRow(db, newId, 'recurring_templates', r);
}

export async function updateRecurring(db: Db, id: string, input: RecurringInput, newId: NewId): Promise<RecurringTemplate> {
  await check(db, input);
  return mutate<RecurringTemplate>(
    db,
    'recurring_templates',
    id,
    () => ({
      kind: input.kind,
      amount_minor: input.amount,
      account_id: input.accountId,
      category_id: input.categoryId,
      title: input.title.trim(),
      frequency: input.frequency,
      next_due_at: input.firstDue,
    }),
    'update',
    newId,
  );
}

export async function setRecurringActive(db: Db, id: string, active: boolean, newId: NewId) {
  return mutate<RecurringTemplate>(db, 'recurring_templates', id, () => ({ is_active: active ? 1 : 0 }), 'update', newId);
}

export async function deleteRecurring(db: Db, id: string, newId: NewId) {
  return mutate<RecurringTemplate>(db, 'recurring_templates', id, () => ({ deleted_at: nowIso() }), 'soft_delete', newId);
}

/**
 * Confirme l'échéance : crée la transaction (montant ajustable) et avance l'échéance,
 * dans une seule transaction SQLite pour ne jamais compter deux fois.
 */
export async function confirmDue(db: Db, id: string, newId: NewId, amount?: number): Promise<Transaction> {
  let created!: Transaction;
  await db.transaction(async (tx) => {
    const r = await tx.first<RecurringTemplate>('select * from recurring_templates where id = ? and deleted_at is null', [id]);
    if (!r) throw new DomainError('Paiement récurrent introuvable.');
    const occurred = new Date(r.next_due_at) > new Date() ? nowIso() : r.next_due_at;
    created = buildTransaction(
      r.user_id,
      {
        kind: r.kind,
        amount_minor: amount ?? r.amount_minor,
        category_id: r.category_id,
        source_account_id: r.kind === 'expense' ? r.account_id : null,
        destination_account_id: r.kind === 'income' ? r.account_id : null,
        title: r.kind === 'income' ? r.title : null,
        merchant: r.kind === 'expense' ? r.title : null,
        occurred_at: occurred,
      },
      newId,
    );
    await tx.run(...insertSql('transactions', created));
    await enqueue(tx, newId, 'transactions', 'create', created, null);
    await advance(tx, r, newId);
  });
  return created;
}

/** Passe l'échéance sans rien enregistrer. */
export async function skipDue(db: Db, id: string, newId: NewId): Promise<void> {
  await db.transaction(async (tx) => {
    const r = await tx.first<RecurringTemplate>('select * from recurring_templates where id = ? and deleted_at is null', [id]);
    if (r) await advance(tx, r, newId);
  });
}

async function advance(tx: Db, r: RecurringTemplate, newId: NewId) {
  const now = nowIso();
  const next = { ...r, next_due_at: nextDue(r.next_due_at, r.frequency), revision: r.revision + 1, client_updated_at: now, updated_at: now };
  await tx.run('update recurring_templates set next_due_at = ?, revision = ?, client_updated_at = ?, updated_at = ? where id = ?', [
    next.next_due_at,
    next.revision,
    now,
    now,
    r.id,
  ]);
  await enqueue(tx, newId, 'recurring_templates', 'update', next, r.revision);
}

export type RecurringRow = RecurringTemplate & { account_name: string | null; category_name: string | null; category_icon: string | null };

export async function listRecurring(db: Db): Promise<RecurringRow[]> {
  return db.all<RecurringRow>(
    `select r.*, a.name as account_name, c.name as category_name, c.icon_key as category_icon
     from recurring_templates r left join accounts a on a.id = r.account_id left join categories c on c.id = r.category_id
     where r.deleted_at is null order by r.is_active desc, r.next_due_at`,
  );
}

export async function getRecurring(db: Db, id: string): Promise<RecurringTemplate | null> {
  return db.first<RecurringTemplate>('select * from recurring_templates where id = ? and deleted_at is null', [id]);
}

/** Échéances actives arrivées à terme (jusqu'à la fin de la journée). */
export async function dueRecurring(db: Db, now: Date = new Date()): Promise<RecurringRow[]> {
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
  return (await listRecurring(db)).filter((r) => r.is_active && r.next_due_at < endOfDay);
}

/** Total mensuel équivalent des paiements actifs, par sens. */
export function monthlyTotals(rows: RecurringTemplate[]): { expense: number; income: number } {
  const out = { expense: 0, income: 0 };
  for (const r of rows) if (r.is_active) out[r.kind] += monthlyEquivalent(r.amount_minor, r.frequency);
  return out;
}
