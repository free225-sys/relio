/** Espace fine insécable, séparateur de milliers en français. */
export const THIN_NBSP = ' ';
/** Espace insécable, entre le montant et la devise. */
export const NBSP = ' ';

/** Masque affiché à la place des montants quand l'utilisateur les cache. */
export const HIDDEN_AMOUNT = '••••••';

/**
 * Formate un montant entier en FCFA, sans décimales : 850000 → « 850 000 ».
 * Le signe n'est pas affiché : utiliser `formatSigned` pour un mouvement.
 */
export function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const digits = Math.round(Math.abs(value)).toString();
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, THIN_NBSP);
}

/** « 850 000 FCFA », ou le masque si `hidden`. */
export function formatMoney(value: number, options: { hidden?: boolean } = {}): string {
  if (options.hidden) return HIDDEN_AMOUNT;
  return `${formatAmount(value)}${NBSP}FCFA`;
}

/** « + 400 000 » pour un revenu, « − 32 500 » pour une dépense (signe moins typographique). */
export function formatSigned(value: number, options: { hidden?: boolean } = {}): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const body = options.hidden ? HIDDEN_AMOUNT : formatAmount(value);
  return sign ? `${sign}${NBSP}${body}` : body;
}

/** Lit un montant saisi au clavier (« 150 000 » → 150000) ; 0 si vide. */
export function parseAmountInput(text: string): number {
  const digits = text.replace(/\D/g, '').slice(0, 11);
  return digits ? Number(digits) : 0;
}
