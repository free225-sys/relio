import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

/**
 * Client Supabase. Les clés viennent des variables d'environnement
 * (voir `.env.example`) : un projet « essai » pour le développement,
 * un projet « production » pour les builds publiés.
 *
 * Tant que les variables ne sont pas renseignées, `supabase` vaut `null` et
 * l'appli tourne sur ses écrans provisoires.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, key as string, {
      auth: {
        // Sur le web pendant le rendu serveur, il n'y a pas de stockage.
        storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
