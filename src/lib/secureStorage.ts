import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Stockage chiffré par le système (Keystore Android, Keychain iOS) pour les petites
 * valeurs sensibles : session Supabase, code PIN haché, état de verrouillage.
 *
 * SecureStore déconseille les valeurs de plus de 2 048 octets ; une session Supabase
 * les dépasse. Les valeurs longues sont donc découpées en morceaux, chacun stocké sous
 * sa propre clé, avec un en-tête qui donne le nombre de morceaux.
 * Aucune valeur ne retombe jamais en clair dans AsyncStorage (stratégie de stockage, §3).
 */

export type KeyValueBackend = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export const CHUNK_SIZE = 1800;
const HEADER_PREFIX = 'chunks:';

/** Les clés SecureStore n'acceptent que lettres, chiffres, « . », « - » et « _ ». */
export function safeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

export function createChunkedStorage(backend: KeyValueBackend): KeyValueBackend {
  const chunkKey = (key: string, i: number) => `${safeKey(key)}.${i}`;

  async function removeChunks(key: string) {
    const header = await backend.getItem(safeKey(key));
    if (header?.startsWith(HEADER_PREFIX)) {
      const count = Number(header.slice(HEADER_PREFIX.length)) || 0;
      for (let i = 0; i < count; i++) await backend.removeItem(chunkKey(key, i));
    }
  }

  return {
    async getItem(key) {
      const head = await backend.getItem(safeKey(key));
      if (head === null) return null;
      if (!head.startsWith(HEADER_PREFIX)) return head;
      const count = Number(head.slice(HEADER_PREFIX.length));
      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        const part = await backend.getItem(chunkKey(key, i));
        if (part === null) return null; // valeur incomplète : on la considère absente
        parts.push(part);
      }
      return parts.join('');
    },
    async setItem(key, value) {
      await removeChunks(key);
      if (value.length <= CHUNK_SIZE && !value.startsWith(HEADER_PREFIX)) {
        await backend.setItem(safeKey(key), value);
        return;
      }
      const count = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < count; i++) {
        await backend.setItem(chunkKey(key, i), value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
      }
      await backend.setItem(safeKey(key), `${HEADER_PREFIX}${count}`);
    },
    async removeItem(key) {
      await removeChunks(key);
      await backend.removeItem(safeKey(key));
    },
  };
}

const nativeBackend: KeyValueBackend = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) =>
    SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};

/** Sur le web (développement seulement), SecureStore n'existe pas : localStorage du navigateur. */
const webBackend: KeyValueBackend = {
  getItem: async (key) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  setItem: async (key, value) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  removeItem: async (key) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

export const secureStorage = createChunkedStorage(Platform.OS === 'web' ? webBackend : nativeBackend);
