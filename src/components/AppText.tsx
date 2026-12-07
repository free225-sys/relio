import { Text, type TextProps } from 'react-native';

import { colors, type as typeScale } from '@/theme/tokens';

type Variant = keyof typeof typeScale;

export type AppTextProps = TextProps & {
  variant?: Variant;
  color?: string;
};

/**
 * Texte de l'appli : police Plus Jakarta Sans et échelle typographique du prototype.
 * Suit la taille de texte choisie dans Android, plafonnée à 1,4× pour que les écrans restent lisibles.
 */
export function AppText({ variant = 'body', color = colors.text, style, maxFontSizeMultiplier = 1.4, ...rest }: AppTextProps) {
  return <Text maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={[typeScale[variant], { color }, style]} />;
}
