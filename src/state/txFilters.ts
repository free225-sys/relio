import { useSyncExternalStore } from 'react';

import type { TransactionKind } from '@/data/model';

/** Filtres de la liste des transactions, partagés entre l'onglet et la feuille de filtres. */
export type TxFilters = {
  year: number;
  month: number;
  kind: TransactionKind | null;
  accountId: string | null;
  categoryId: string | null;
  search: string;
};

const now = new Date();
let state: TxFilters = { year: now.getFullYear(), month: now.getMonth(), kind: null, accountId: null, categoryId: null, search: '' };
const listeners = new Set<() => void>();

export function setTxFilters(patch: Partial<TxFilters>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function shiftMonth(delta: number) {
  const d = new Date(state.year, state.month + delta, 1);
  setTxFilters({ year: d.getFullYear(), month: d.getMonth() });
}

export function useTxFilters(): TxFilters {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
