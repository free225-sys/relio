import NetInfo from '@react-native-community/netinfo';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import type { Db } from '@/data/db';
import { getDb } from '@/data/nativeDb';
import { supabaseRemote } from '@/data/remote';
import { ensureLocalUser, pendingCount, wipeUserData, type NewId } from '@/data/repo';
import { drainQueue, pullChanges } from '@/data/sync';
import { supabase } from '@/lib/supabase';
import { clearDataError, reportDataError } from '@/state/errors';

type SyncState = { pending: number; blocked: number; syncing: boolean; online: boolean; lastError: string | null };

type DataContextValue = {
  db: Db | null;
  userId: string | null;
  newId: NewId;
  /** Incrémenté à chaque écriture locale ou réception : les écrans relisent leurs données. */
  version: number;
  sync: SyncState;
  /** À appeler après chaque écriture locale. */
  changed(): void;
  syncNow(): Promise<void>;
};

const DataContext = createContext<DataContextValue | null>(null);

const newId: NewId = () => Crypto.randomUUID();

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [db, setDb] = useState<Db | null>(null);
  const [version, setVersion] = useState(0);
  const [sync, setSync] = useState<SyncState>({ pending: 0, blocked: 0, syncing: false, online: true, lastError: null });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUser = useRef<string | null>(null);
  const wasOnline = useRef(true);

  const refreshCounts = useCallback(async (d: Db) => {
    const counts = await pendingCount(d);
    setSync((s) => ({ ...s, ...counts }));
  }, []);

  const syncNow = useCallback(async () => {
    if (!db || !userId || !supabase) return;
    setSync((s) => ({ ...s, syncing: true }));
    try {
      const api = supabaseRemote(supabase);
      await drainQueue(db, api);
      const applied = await pullChanges(db, api);
      if (applied > 0) setVersion((v) => v + 1);
      setSync((s) => ({ ...s, lastError: null }));
    } catch (e) {
      setSync((s) => ({ ...s, lastError: e instanceof Error ? e.message : String(e) }));
    } finally {
      await refreshCounts(db);
      setSync((s) => ({ ...s, syncing: false }));
    }
  }, [db, userId, refreshCounts]);

  // Ouverture de la base et rattachement à l'utilisateur ; effacement à la déconnexion (§18).
  useEffect(() => {
    let active = true;
    (async () => {
      const d = await getDb();
      if (!active) return;
      if (userId) {
        await ensureLocalUser(d, userId);
        lastUser.current = userId;
      } else if (lastUser.current) {
        await wipeUserData(d);
        lastUser.current = null;
      }
      setDb(d);
      setVersion((v) => v + 1);
      await refreshCounts(d);
    })();
    return () => {
      active = false;
    };
  }, [userId, refreshCounts]);

  // Envoi au démarrage, au retour au premier plan et au retour du réseau.
  useEffect(() => {
    if (!db || !userId) return;
    syncNow();
    const app = AppState.addEventListener('change', (s) => s === 'active' && syncNow());
    const net = NetInfo.addEventListener((state) => {
      const online = !!state.isConnected && state.isInternetReachable !== false;
      if (online && !wasOnline.current) syncNow();
      wasOnline.current = online;
      setSync((s) => ({ ...s, online }));
    });
    return () => {
      app.remove();
      net();
    };
  }, [db, userId, syncNow]);

  const changed = useCallback(() => {
    clearDataError();
    setVersion((v) => v + 1);
    if (db) refreshCounts(db);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => syncNow(), 800);
  }, [db, refreshCounts, syncNow]);

  const value = useMemo(
    () => ({ db: userId ? db : null, userId, newId, version, sync, changed, syncNow }),
    [db, userId, version, sync, changed, syncNow],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData doit être utilisé dans <DataProvider>.');
  return ctx;
}

/**
 * Charge une donnée locale et la relit à chaque changement. Une lecture qui échoue
 * garde la dernière valeur, et le bandeau commun propose « Réessayer ».
 */
export function useQuery<T>(load: (db: Db) => Promise<T>, deps: unknown[] = []): { data: T | null; loading: boolean; error: boolean } {
  const { db, version } = useData();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!db) return;
    let active = true;
    load(db).then(
      (d) => {
        if (!active) return;
        setData(d);
        setLoading(false);
        setError(false);
      },
      (e: unknown) => {
        if (!active) return;
        setLoading(false);
        setError(true);
        reportDataError(e);
      },
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, ...deps]);
  return { data, loading, error };
}
