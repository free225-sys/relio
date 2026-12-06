/** Longueur du code reçu par e-mail (réglage « Email OTP Length » de Supabase). */
export const OTP_LENGTH = 6;
/** Longueur du code PIN de déverrouillage. */
export const PIN_LENGTH = 6;
export const PASSWORD_MIN_LENGTH = 8;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email) return 'Ce champ est obligatoire.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Adresse e-mail invalide.';
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Ce champ est obligatoire.';
  if (value.length < PASSWORD_MIN_LENGTH) return `Au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  if (!/[A-Za-zÀ-ÿ]/.test(value) || !/\d/.test(value)) return 'Au moins une lettre et un chiffre.';
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  if (!confirmation) return 'Ce champ est obligatoire.';
  if (password !== confirmation) return 'Les deux mots de passe ne correspondent pas.';
  return null;
}

export function validateFullName(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Ce champ est obligatoire.';
  if (name.length < 2) return 'Nom trop court.';
  return null;
}

export function validateOtp(value: string): string | null {
  if (!new RegExp(`^\\d{${OTP_LENGTH}}$`).test(value)) return `Saisissez les ${OTP_LENGTH} chiffres du code.`;
  return null;
}

/** Refuse les codes PIN trop faciles : tous identiques ou suite simple. */
export function validatePin(pin: string): string | null {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) return `Le code doit compter ${PIN_LENGTH} chiffres.`;
  if (/^(\d)\1+$/.test(pin)) return 'Évitez les chiffres tous identiques.';
  const digits = pin.split('').map(Number);
  const steps = digits.slice(1).map((d, i) => d - (digits[i] ?? 0));
  if (steps.every((s) => s === 1) || steps.every((s) => s === -1)) return 'Évitez les suites comme 123456.';
  return null;
}

/** Prénom pour saluer l'utilisateur : premier mot du nom complet. */
export function firstName(fullName: string | null | undefined): string | null {
  const first = fullName?.trim().split(/\s+/)[0];
  return first ? first : null;
}
