import { nowIso, type Db } from '@/data/db';
import { ARRAY_COLUMNS, BOOLEAN_COLUMNS, SYNC_COLUMNS, type EntityType } from '@/data/model';
import { canonicalPayload } from '@/data/repo';

/**
 * Envoi de la file locale vers Supabase, selon le contrat docs/SYNC_QUEUE_CONTRACT.md :
 * ordre d'arrivée, un seul envoi à la fois, accusé vérifié, révisions strictes,
 * pas de relance aveugle des erreurs de validation ou de conflit.
 */

export type RemoteError = { code?: string; message?: string; status?: number; network?: boolean };
export type RemoteResult<T> = { data: T | null; error: RemoteError | null };

/** Opérations distantes utilisées par la synchronisation (implémentées avec supabase-js). */
export interface RemoteApi {
  insert(table: EntityType, payload: Record<string, unknown>): Promise<RemoteResult<Record<string, unknown>>>;
  update(
    table: EntityType,
    id: string,
    baseRevision: number,
    payload: Record<string, unknown>,
  ): Promise<RemoteResult<Record<string, unknown>[]>>;
  fetch(table: EntityType, id: string): Promise<RemoteResult<Record<string, unknown>>>;
  /** Lignes modifiées après le curseur (updated_at, id), tombstones comprises. */
  pull(table: EntityType, after: { updatedAt: string; id: string } | null, limit: number): Promise<RemoteResult<Record<string, unknown>[]>>;
}

type QueueRow = {
  mutation_id: string;
  user_id: string;
  entity_type: EntityType;
  entity_id: string;
  operation: 'create' | 'update' | 'soft_delete';
  payload_json: string;
  base_revision: number | null;
  target_revision: number;
  state: string;
  attempts: number;
  next_retry_at: string | null;
};

export type DrainReport = { sent: number; retried: number; conflicts: number; failed: number };

const MAX_BACKOFF_MS = 15 * 60 * 1000;

/** Attente exponentielle avec aléa (§11) : 2 s, 4 s, 8 s… plafonnée à 15 min. */
export function backoffMs(attempts: number, random: () => number = Math.random): number {
  const base = Math.min(MAX_BACKOFF_MS, 2000 * 2 ** Math.max(0, attempts - 1));
  return Math.round(base * (0.5 + random() / 2));
}

/** Normalise une valeur pour comparer l'état local voulu et la ligne serveur (§8). */
function norm(col: string, v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (BOOLEAN_COLUMNS.has(col)) return Boolean(v);
  if (ARRAY_COLUMNS.has(col)) return typeof v === 'string' ? JSON.parse(v) : v;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) {
    const t = Date.parse(v);
    return Number.isNaN(t) ? v : new Date(t).toISOString();
  }
  if (typeof v === 'string' && /^-?\d+$/.test(v) && (col.endsWith('_minor') || col === 'revision')) return Number(v);
  return v;
}

/** Vrai si la ligne serveur correspond exactement à l'état voulu (hors champs serveur). */
export function sameCanonical(entity: EntityType, intended: Record<string, unknown>, server: Record<string, unknown>): boolean {
  return SYNC_COLUMNS[entity].every((col) => {
    if (col === 'client_updated_at') return true; // horodatage technique, pas une donnée métier
    return JSON.stringify(norm(col, intended[col])) === JSON.stringify(norm(col, server[col]));
  });
}

const NETWORK_CODES = new Set(['PGRST000', 'PGRST001', 'PGRST002']);

function isTransient(e: RemoteError): boolean {
  if (e.network) return true;
  if (e.status && (e.status >= 500 || e.status === 408 || e.status === 429)) return true;
  if (e.code && (NETWORK_CODES.has(e.code) || e.code === '40001' || e.code === '40P01')) return true;
  return false;
}

function isRevisionConflict(e: RemoteError): boolean {
  return e.code === '23514' && (e.message ?? '').startsWith('RELIO revision conflict');
}

let draining: Promise<DrainReport> | null = null;

/** Lance un envoi de la file ; si un envoi est en cours, renvoie celui-ci (§12). */
export function drainQueue(db: Db, api: RemoteApi, now: () => number = Date.now): Promise<DrainReport> {
  draining ??= drain(db, api, now).finally(() => {
    draining = null;
  });
  return draining;
}

async function setState(db: Db, m: QueueRow, state: string, error?: RemoteError, retryAt?: string | null) {
  await db.run(
    `update sync_queue set state = ?, attempts = ?, next_retry_at = ?, last_error_code = ?, last_error_message = ?, updated_at = ? where mutation_id = ?`,
    [
      state,
      error ? m.attempts + 1 : m.attempts,
      retryAt ?? null,
      error?.code ?? (error?.network ? 'network' : null),
      error ? (error.message ?? '').slice(0, 200) : null,
      nowIso(),
      m.mutation_id,
    ],
  );
}

async function acknowledge(db: Db, m: QueueRow, server: Record<string, unknown> | null) {
  await db.transaction(async (tx) => {
    await tx.run('delete from sync_queue where mutation_id = ?', [m.mutation_id]);
    if (server?.updated_at) {
      await tx.run(`update ${m.entity_type} set updated_at = ? where id = ? and revision = ?`, [
        String(server.updated_at),
        m.entity_id,
        m.target_revision,
      ]);
    }
  });
}

/** Après un échec ambigu : on relit la ligne serveur et on acquitte si elle est déjà dans l'état voulu (§7, §8). */
async function reconcile(db: Db, api: RemoteApi, m: QueueRow, intended: Record<string, unknown>, cause: RemoteError): Promise<'ack' | 'conflict' | 'retry'> {
  const fetched = await api.fetch(m.entity_type, m.entity_id);
  if (fetched.error) {
    if (isTransient(fetched.error)) return 'retry';
    await setState(db, m, 'blocked_conflict', cause);
    return 'conflict';
  }
  const row = fetched.data;
  if (row && row.id === m.entity_id && row.user_id === m.user_id && Number(row.revision) === m.target_revision && sameCanonical(m.entity_type, intended, row)) {
    await acknowledge(db, m, row);
    return 'ack';
  }
  await setState(db, m, 'blocked_conflict', cause);
  return 'conflict';
}

async function drain(db: Db, api: RemoteApi, now: () => number): Promise<DrainReport> {
  const report: DrainReport = { sent: 0, retried: 0, conflicts: 0, failed: 0 };
  // Une mutation laissée « en vol » par un arrêt de l'appli repart en attente.
  await db.run(`update sync_queue set state = 'pending' where state = 'in_flight'`);
  const queue = await db.all<QueueRow>(`select * from sync_queue where state = 'pending' order by created_at, rowid`);
  const stopped = new Set<string>(
    (await db.all<{ entity_id: string }>(`select entity_id from sync_queue where state in ('blocked_conflict','failed_permanent')`)).map((r) => r.entity_id),
  );

  const applyOutcome = async (outcome: 'ack' | 'conflict' | 'retry', m: QueueRow) => {
    if (outcome === 'ack') {
      report.sent++;
      return;
    }
    stopped.add(m.entity_id);
    if (outcome === 'conflict') {
      report.conflicts++;
      return;
    }
    await setState(db, m, 'pending', { network: true }, new Date(now() + backoffMs(m.attempts + 1)).toISOString());
    report.retried++;
  };

  for (const m of queue) {
    // L'ordre est gardé par entité : on n'envoie rien derrière une mutation bloquée ou en attente de relance.
    if (stopped.has(m.entity_id)) continue;
    if (m.next_retry_at && Date.parse(m.next_retry_at) > now()) {
      stopped.add(m.entity_id);
      continue;
    }
    await setState(db, m, 'in_flight');
    const intended = JSON.parse(m.payload_json) as Record<string, unknown>;

    const result =
      m.operation === 'create'
        ? await api.insert(m.entity_type, intended)
        : await api.update(m.entity_type, m.entity_id, m.base_revision ?? 0, intended);

    if (!result.error) {
      const row = Array.isArray(result.data) ? result.data[0] : result.data;
      if (row && Number(row.revision) === m.target_revision) {
        await acknowledge(db, m, row);
        report.sent++;
        continue;
      }
      // Mise à jour sans ligne touchée : révision déjà avancée ou ligne invisible.
      await applyOutcome(await reconcile(db, api, m, intended, { code: 'zero_rows', message: 'Aucune ligne mise à jour' }), m);
      continue;
    }

    const e = result.error;
    if (isTransient(e)) {
      await setState(db, m, 'pending', e, new Date(now() + backoffMs(m.attempts + 1)).toISOString());
      report.retried++;
      stopped.add(m.entity_id);
      continue;
    }
    if ((m.operation === 'create' && e.code === '23505') || isRevisionConflict(e)) {
      await applyOutcome(await reconcile(db, api, m, intended, e), m);
      continue;
    }
    // Validation, droits, contrainte : pas de relance aveugle ; la donnée locale est gardée (§14).
    await setState(db, m, 'failed_permanent', e);
    report.failed++;
    stopped.add(m.entity_id);
  }
  return report;
}

const PULL_TABLES: EntityType[] = ['categories', 'accounts', 'transactions', 'budgets', 'savings_goals', 'goal_contributions', 'recurring_templates'];
const PULL_PAGE = 500;

function toLocal(entity: EntityType, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of [...SYNC_COLUMNS[entity], 'created_at', 'updated_at']) {
    const v = row[col] ?? null;
    out[col] = BOOLEAN_COLUMNS.has(col)
      ? v
        ? 1
        : 0
      : ARRAY_COLUMNS.has(col) && Array.isArray(v)
        ? JSON.stringify(v)
        : typeof v === 'string' && /^-?\d+$/.test(v) && col.endsWith('_minor') ? Number(v) : v;
  }
  return out;
}

/**
 * Récupère les lignes du serveur modifiées depuis le dernier passage (nouvel appareil,
 * réinstallation). Une ligne qui a des envois locaux en attente n'est pas écrasée.
 */
export async function pullChanges(db: Db, api: RemoteApi): Promise<number> {
  let applied = 0;
  for (const table of PULL_TABLES) {
    const key = `pull_cursor_${table}`;
    const saved = await db.first<{ value: string }>('select value from meta where key = ?', [key]);
    let cursor = saved ? (JSON.parse(saved.value) as { updatedAt: string; id: string }) : null;
    for (;;) {
      const page = await api.pull(table, cursor, PULL_PAGE);
      if (page.error) throw Object.assign(new Error(page.error.message ?? 'pull'), page.error);
      const rows = page.data ?? [];
      if (rows.length === 0) break;
      await db.transaction(async (tx) => {
        for (const raw of rows) {
          const local = toLocal(table, raw);
          const pending = await tx.first<{ n: number }>('select count(*) as n from sync_queue where entity_id = ?', [String(local.id)]);
          if ((pending?.n ?? 0) > 0) continue;
          const cols = Object.keys(local);
          await tx.run(
            `insert or replace into ${table} (${cols.join(', ')}) values (${cols.map(() => '?').join(', ')})`,
            cols.map((c) => local[c] as string | number | null),
          );
          applied++;
        }
        const last = rows[rows.length - 1]!;
        cursor = { updatedAt: String(last.updated_at), id: String(last.id) };
        await tx.run('insert or replace into meta(key, value) values (?, ?)', [key, JSON.stringify(cursor)]);
      });
      if (rows.length < PULL_PAGE) break;
    }
  }
  return applied;
}

export { canonicalPayload };
