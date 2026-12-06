import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { secureStorage } from '@/lib/secureStorage';

/**
 * Client Supabase. L'URL et la clé publique viennent des variables d'environnement :
 * `.env` (projet de test relio-dev-lot02, versionné car public), remplacé dans les
 * builds de production par l'environnement EAS « production ».
 *
 * Si les variables manquent, `supabase` vaut `null` et l'appli reste utilisable
 * sur ses écrans provisoires.
 */
export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && publishableKey);

/** Référence du projet, lue dans l'URL : « wppxliwjbrnrougrdmos ». */
export const supabaseProjectRef = supabaseUrl.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, publishableKey, {
      auth: {
        // Session dans le stockage chiffré du système (jamais en clair).
        // Sur le web pendant le rendu serveur, il n'y a pas de stockage.
        storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export type SupabaseHealth =
  | { state: 'non_configure' }
  | { state: 'joignable'; service: string }
  | { state: 'refuse'; status: number }
  | { state: 'injoignable'; message: string };

/**
 * Vérifie que le service d'authentification du projet répond avec la clé publique.
 * Ne lit aucune donnée utilisateur : c'est un simple contrôle de branchement.
 */
export async function checkSupabaseHealth(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<SupabaseHealth> {
  if (!isSupabaseConfigured) return { state: 'non_configure' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: publishableKey },
      signal: controller.signal,
    });
    if (!response.ok) return { state: 'refuse', status: response.status };
    const body = (await response.json().catch(() => ({}))) as { name?: string };
    return { state: 'joignable', service: body.name ?? 'Auth' };
  } catch (error) {
    return { state: 'injoignable', message: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
}
