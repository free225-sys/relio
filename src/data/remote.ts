import type { SupabaseClient } from '@supabase/supabase-js';

import type { EntityType } from '@/data/model';
import type { RemoteApi, RemoteError, RemoteResult } from '@/data/sync';

type PgResponse<T> = { data: T | null; error: { code?: string; message?: string } | null; status: number };

function toError(res: PgResponse<unknown>): RemoteError | null {
  if (!res.error) return null;
  const message = res.error.message ?? '';
  const network = res.status === 0 || /network request failed|failed to fetch|fetch failed|timeout/i.test(message);
  return { code: res.error.code, message, status: res.status, network };
}

async function guard<T>(run: () => PromiseLike<PgResponse<T>>): Promise<RemoteResult<T>> {
  try {
    const res = await run();
    return { data: res.data, error: toError(res as PgResponse<unknown>) };
  } catch (e) {
    return { data: null, error: { network: true, message: e instanceof Error ? e.message : String(e) } };
  }
}

/** Opérations distantes de la synchronisation, par l'API Data de Supabase (RLS appliquée). */
export function supabaseRemote(client: SupabaseClient): RemoteApi {
  return {
    insert: (table, payload) => guard(() => client.from(table).insert(payload).select().single()),
    update: (table, id, baseRevision, payload) =>
      guard(() => client.from(table).update(payload).eq('id', id).eq('revision', baseRevision).select()),
    fetch: (table, id) => guard(() => client.from(table).select('*').eq('id', id).maybeSingle()),
    pull: (table: EntityType, after, limit) =>
      guard(() => {
        let q = client.from(table).select('*').order('updated_at', { ascending: true }).order('id', { ascending: true }).limit(limit);
        if (after) q = q.or(`updated_at.gt.${after.updatedAt},and(updated_at.eq.${after.updatedAt},id.gt.${after.id})`);
        return q;
      }),
  };
}
