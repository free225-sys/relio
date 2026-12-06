/**
 * Traduit les erreurs de Supabase Auth en messages pour l'utilisateur.
 * Les codes viennent du champ `code` des erreurs Auth ; le message anglais sert de repli.
 */
export type AuthErrorKind =
  | 'identifiants'
  | 'email_non_confirme'
  | 'code_invalide'
  | 'trop_de_demandes'
  | 'compte_existant'
  | 'mot_de_passe_faible'
  | 'meme_mot_de_passe'
  | 'hors_ligne'
  | 'inconnue';

export type AuthErrorLike = { code?: string; message?: string; status?: number; name?: string } | null | undefined;

export function classifyAuthError(error: AuthErrorLike): AuthErrorKind {
  if (!error) return 'inconnue';
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) return 'identifiants';
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) return 'email_non_confirme';
  if (code === 'otp_expired' || code === 'otp_disabled' || message.includes('token has expired or is invalid')) return 'code_invalide';
  if (code.startsWith('over_') || error.status === 429 || message.includes('rate limit')) return 'trop_de_demandes';
  if (code === 'user_already_exists' || code === 'email_exists' || message.includes('already registered')) return 'compte_existant';
  if (code === 'weak_password') return 'mot_de_passe_faible';
  if (code === 'same_password') return 'meme_mot_de_passe';
  if (
    error.name === 'AuthRetryableFetchError' ||
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    error.status === 0
  )
    return 'hors_ligne';
  return 'inconnue';
}

export const AUTH_ERROR_MESSAGES: Record<AuthErrorKind, string> = {
  identifiants: 'Adresse e-mail ou mot de passe incorrect.',
  email_non_confirme: 'Votre adresse e-mail n’est pas encore vérifiée. Saisissez le code reçu par e-mail.',
  code_invalide: 'Code incorrect ou expiré. Vérifiez le dernier e-mail reçu ou demandez un nouveau code.',
  trop_de_demandes: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.',
  compte_existant: 'Un compte existe déjà avec cette adresse. Connectez-vous ou réinitialisez le mot de passe.',
  mot_de_passe_faible: 'Mot de passe trop faible. Choisissez-en un plus long ou plus varié.',
  meme_mot_de_passe: 'Le nouveau mot de passe doit être différent de l’ancien.',
  hors_ligne: 'Connexion internet indisponible. Vérifiez votre connexion et réessayez.',
  inconnue: 'Une erreur est survenue. Réessayez dans un instant.',
};

export function authErrorMessage(error: AuthErrorLike): string {
  return AUTH_ERROR_MESSAGES[classifyAuthError(error)];
}
