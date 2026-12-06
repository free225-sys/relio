/**
 * Jetons de design repris du prototype RELIO (Claude Design, novembre 2026).
 *
 * Les gris de texte du prototype (#8A918F, #9AA19F) ont été foncés pour
 * atteindre un contraste d'au moins 4,5:1 sur le fond de l'appli (WCAG AA).
 */
export const colors = {
  // Fonds
  background: '#F6F6F4',
  surface: '#FFFFFF',
  surfaceMuted: '#FBFBFA',
  chip: '#F1F2EF',
  track: '#EDEFEC',
  divider: '#DDE0DC',
  disabled: '#D8DEDA',

  // Texte
  text: '#14181A',
  textStrong: '#4A524F',
  textSecondary: '#5C6563',
  textTertiary: '#646D6B',
  textOnPrimary: '#FFFFFF',
  placeholder: '#8A918F',

  // Marque
  primary: '#1B5E43',
  primaryPressed: '#134432',
  primaryLoading: '#2E7355',
  primaryDark: '#123F2E',
  primaryDeepest: '#0C2C20',
  primaryTint: '#F2F7F4',
  primaryTintText: '#2E5445',
  lime: '#C9E265',

  // États
  danger: '#B3402F',
  dangerTint: '#FBEFEC',
  warning: '#B4741C',
  warningText: '#946318',
  warningTint: '#FBF4E8',
  info: '#4A5A7A',
  infoTint: '#EFF1F6',

  // Bordures (rgba de #14181A)
  border: 'rgba(20,24,26,0.07)',
  borderStrong: 'rgba(20,24,26,0.1)',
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
