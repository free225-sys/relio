import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** Préférence « masquer les montants » de l'accueil (non sensible : AsyncStorage). */
const KEY = 'relio.hideAmounts';
let hidden = false;
const listeners = new Set<() => void>();

AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === '1') setHidden(true);
  })
  .catch(() => undefined);

export function setHidden(next: boolean) {
  hidden = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, next ? '1' : '0').catch(() => undefined);
}

export function useHiddenAmounts(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => hidden,
  );
}
