import { nowIso, type Db } from '@/data/db';
import type { Category, CategoryKind } from '@/data/model';
import { DomainError, createRow, mutate, type NewId } from '@/data/repo';

/** Catégories personnelles (les catégories système ne se modifient pas). */

type OwnCategory = Category & { user_id: string };

export async function listAllCategories(db: Db): Promise<(Category & { uses: number })[]> {
  return db.all<Category & { uses: number }>(
    `select c.*, (select count(*) from transactions t where t.category_id = c.id and t.deleted_at is null) as uses
     from categories c where c.deleted_at is null order by c.category_kind, c.is_system desc, c.is_archived, c.sort_order, c.name`,
  );
}

async function assertUniqueName(db: Db, name: string, kind: CategoryKind, exceptId?: string) {
  const dup = await db.first<{ n: number }>(
    'select count(*) as n from categories where deleted_at is null and category_kind = ? and lower(name) = lower(?) and id <> ?',
    [kind, name, exceptId ?? ''],
  );
  if (dup?.n) throw new DomainError('Une catégorie porte déjà ce nom.');
}

export async function createCategory(db: Db, userId: string, input: { name: string; kind: CategoryKind; iconKey: string }, newId: NewId): Promise<Category> {
  const name = input.name.trim();
  if (!name) throw new DomainError('Donnez un nom à la catégorie.');
  await assertUniqueName(db, name, input.kind);
  const max = await db.first<{ m: number | null }>('select max(sort_order) as m from categories where category_kind = ?', [input.kind]);
  const now = nowIso();
  const c: OwnCategory = {
    id: newId(),
    user_id: userId,
    name,
    category_kind: input.kind,
    icon_key: input.iconKey,
    is_system: 0,
    is_archived: 0,
    sort_order: (max?.m ?? 0) + 10,
    revision: 1,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
  return createRow(db, newId, 'categories', c);
}

async function own(db: Db, id: string): Promise<OwnCategory> {
  const c = await db.first<OwnCategory>('select * from categories where id = ? and deleted_at is null', [id]);
  if (!c) throw new DomainError('Catégorie introuvable.');
  if (c.is_system) throw new DomainError('Les catégories par défaut ne se modifient pas.');
  return c;
}

export async function updateCategory(db: Db, id: string, patch: { name?: string; iconKey?: string; archived?: boolean }, newId: NewId): Promise<Category> {
  const c = await own(db, id);
  const name = patch.name?.trim();
  if (patch.name !== undefined && !name) throw new DomainError('Donnez un nom à la catégorie.');
  if (name && name.toLowerCase() !== c.name.toLowerCase()) await assertUniqueName(db, name, c.category_kind, id);
  return mutate<OwnCategory>(
    db,
    'categories',
    id,
    () => ({
      ...(name ? { name } : {}),
      ...(patch.iconKey ? { icon_key: patch.iconKey } : {}),
      ...(patch.archived !== undefined ? { is_archived: patch.archived ? 1 : 0 } : {}),
    }),
    'update',
    newId,
  );
}

/** Supprime une catégorie jamais utilisée ; sinon il faut l'archiver (l'historique la garde). */
export async function deleteCategory(db: Db, id: string, newId: NewId): Promise<void> {
  await own(db, id);
  const used = await db.first<{ n: number }>(
    `select (select count(*) from transactions where category_id = ? and deleted_at is null)
          + (select count(*) from budgets where category_id = ? and deleted_at is null)
          + (select count(*) from recurring_templates where category_id = ? and deleted_at is null) as n`,
    [id, id, id],
  );
  if (used?.n) throw new DomainError('Cette catégorie est utilisée : archivez-la plutôt.');
  await mutate<OwnCategory>(db, 'categories', id, () => ({ deleted_at: nowIso() }), 'soft_delete', newId);
}
