/**
 * Jetons de design de RELIO.
 *
 * Refonte du 2026-12-07 : palette « nature » choisie par Relais IT (palettedecouleur.net),
 * cinq teintes — #131B2B, #20263C, #4D5B7A, #8490AC, #E6E7E4. Les autres valeurs en dérivent.
 * Contrastes vérifiés (WCAG AA) : texte blanc sur primary 6,8:1 ; primary sur le fond 6,1:1 ;
 * textSecondary 5,5:1 et textTertiary 5,0:1 sur le fond. Rouge et ambre restent pour
 * le sens (erreur, alerte), absents de la palette.
 */
export const palette = {
  ink: '#131B2B',
  night: '#20263C',
  slate: '#4D5B7A',
  mist: '#8490AC',
  stone: '#E6E7E4',
} as const;

export const colors = {
  // Fonds
  background: '#F3F3F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F9F9F8',
  chip: '#ECEDEA',
  track: palette.stone,
  divider: '#D6D8DC',
  disabled: '#CDD1DA',

  // Texte
  text: palette.ink,
  textStrong: '#3A4458',
  textSecondary: '#59627A',
  textTertiary: '#5F687F',
  textOnPrimary: '#FFFFFF',
  placeholder: '#8A91A3',

  // Marque
  primary: palette.slate,
  primaryPressed: '#3E4A66',
  primaryLoading: '#6A7795',
  primaryDark: palette.night,
  primaryDeepest: palette.ink,
  primaryTint: '#ECEEF3',
  primaryTintText: '#3A4562',
  /** Accent sur fond sombre (icône, coin du logo, barres sur les cartes foncées). */
  accent: palette.mist,
  /** Logo : R blanc à jambe brume, sur carré nuit. */
  brand: palette.night,

  // États
  danger: '#B3402F',
  dangerTint: '#FBEFEC',
  warning: '#B4741C',
  warningText: '#946318',
  warningTint: '#FBF4E8',
  info: palette.slate,
  infoTint: '#EEF0F5',
  /** Fond doux des tendances à la baisse et des montants positifs. */
  positiveTint: '#E8EBF2',

  // Bordures (rgba de l'encre #131B2B)
  border: 'rgba(19,27,43,0.08)',
  borderStrong: 'rgba(19,27,43,0.12)',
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
