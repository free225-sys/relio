/** `top` : le bloc monte en haut de la page. `auto` : la page ne bouge que si le bloc n'est pas entier. */
export type RevealAlign = 'top' | 'auto';

/** Espace laissé entre le bloc et le bord de la page. */
const GAP = 16;

/**
 * Position de défilement qui met un bloc au premier plan, ou `null` s'il l'est déjà.
 * `top` est la position du bloc dans la page visible ; `lead`, la hauteur à garder
 * au-dessus de lui (son titre, par exemple).
 */
export function scrollTarget(p: { offset: number; top: number; height: number; viewport: number; align: RevealAlign; lead: number }): number | null {
  const start = p.top - p.lead - GAP;
  const end = p.top + p.height + GAP;
  let move = 0;
  if (p.align === 'top' || start < 0 || end - start > p.viewport) move = start;
  else if (end > p.viewport) move = end - p.viewport;
  // Bloc entièrement visible, ou déplacement imperceptible.
  if (p.align === 'auto' && p.top >= 0 && p.top + p.height <= p.viewport) return null;
  const y = Math.max(0, p.offset + move);
  return Math.abs(y - p.offset) < 4 ? null : y;
}
