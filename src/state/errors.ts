import { useSyncExternalStore } from 'react';

/** Dernière erreur de lecture locale, affichée par un bandeau commun avec « Réessayer ». */
let current: string | null = null;
const listeners = new Set<() => void>();

export function reportDataError(e: unknown) {
  current = e instanceof Error ? e.message : String(e);
  listeners.forEach((l) => l());
  console.warn('[RELIO] lecture locale impossible', current);
}

export function clearDataError() {
  if (current === null) return;
  current = null;
  listeners.forEach((l) => l());
}

export function useDataError(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
