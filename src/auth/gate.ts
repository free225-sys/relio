/**
 * Règles d'accès aux écrans selon l'état de la session. Fonction pure, testée à part :
 * elle dit vers quel écran rediriger, ou `null` si l'écran demandé est permis.
 */

export type GateState = {
  ready: boolean;
  signedIn: boolean;
  onboarded: boolean;
  hasPin: boolean;
  locked: boolean;
  /** Réinitialisation du mot de passe en cours : rester sur /reset-password. */
  recovering: boolean;
};

/** Écrans ouverts sans session. */
export const PUBLIC_PATHS = [
  '/splash',
  '/onboarding',
  '/login',
  '/register',
  '/verify',
  '/forgot',
  '/forgot/sent',
  '/reset-password',
  '/legal',
] as const;

/** Écrans de l'accès qu'un utilisateur connecté n'a plus à voir. */
const SIGNED_OUT_ONLY = new Set<string>(PUBLIC_PATHS.filter((p) => p !== '/legal'));

export function resolveRedirect(state: GateState, path: string): string | null {
  if (!state.ready) return null;

  if (state.recovering) return path === '/reset-password' ? null : '/reset-password';

  const entry = state.onboarded ? '/login' : '/onboarding';

  if (!state.signedIn) {
    if (path === '/' || path === '/splash') return entry;
    return (PUBLIC_PATHS as readonly string[]).includes(path) ? null : entry;
  }

  if (!state.hasPin) return path === '/biometric-setup' ? null : '/biometric-setup';

  if (state.locked) return path === '/lock' ? null : '/lock';

  if (path === '/' || path === '/lock' || SIGNED_OUT_ONLY.has(path)) return '/home';

  return null;
}
