/**
 * Jetons de design de RELIO.
 *
 * Palette du 2026-12-31, choisie par Relais IT : #FFFFFF, #F0F2F0, #C8CEC9, #4A4F4B, #121513,
 * plus un vert réservé à ce qui est positif (revenu, budget tenu, confirmation) et à l'arc du logo.
 * Rouge et ambre restent pour l'erreur et l'alerte.
 * Contrastes vérifiés (WCAG AA) dans `src/__tests__/contrast.test.ts`.
 */
export const palette = {
  ink: '#121513',
  graphite: '#4A4F4B',
  mist: '#C8CEC9',
  stone: '#F0F2F0',
  white: '#FFFFFF',
  green: '#11704F',
  /** Vert vif : sur fond noir et dans les graphiques, jamais pour un texte sur fond clair. */
  mint: '#4CC98D',
} as const;

export const colors = {
  // Fonds
  background: palette.stone,
  surface: palette.white,
  surfaceMuted: '#F8F9F8',
  chip: '#E6E9E6',
  track: '#DFE3E0',
  divider: palette.mist,
  disabled: palette.mist,

  // Texte
  text: palette.ink,
  textStrong: '#2A2E2B',
  textSecondary: palette.graphite,
  textTertiary: '#626863',
  textOnPrimary: palette.white,
  placeholder: '#868D88',

  // Marque
  primary: palette.ink,
  primaryPressed: '#2E332F',
  primaryLoading: palette.graphite,
  primaryDark: palette.ink,
  primaryDeepest: '#0B0D0C',
  primaryTint: '#E9ECE9',
  primaryTintText: '#2A2E2B',
  /** Accent sur fond sombre (arc du logo, barres sur les cartes foncées). */
  accent: palette.mint,
  /** Logo : R blanc à jambe verte, sur carré noir. */
  brand: palette.ink,

  // États
  /** Ce qui va bien : revenu, budget tenu, objectif atteint, enregistrement réussi. */
  positive: palette.green,
  positiveTint: '#E3F5EC',
  danger: '#B3402F',
  dangerTint: '#FBEFEC',
  warning: '#B4741C',
  warningText: '#8A5A12',
  warningTint: '#FBF4E8',
  info: palette.graphite,
  infoTint: '#E9ECE9',

  // Bordures
  border: 'rgba(18,21,19,0.08)',
  borderStrong: palette.mist,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

/** Taille minimale d'une zone tactile, en points. */
export const minTouch = 44;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const type = {
  display: { fontFamily: fonts.bold, fontSize: 30, letterSpacing: -1 },
  title: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.bold, fontSize: 15 },
  body: { fontFamily: fonts.medium, fontSize: 14 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 14 },
  label: { fontFamily: fonts.semibold, fontSize: 12.5 },
  caption: { fontFamily: fonts.medium, fontSize: 12 },
} as const;
