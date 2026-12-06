import { Text, type TextProps } from 'react-native';

import { colors, type as typeScale } from '@/theme/tokens';

type Variant = keyof typeof typeScale;

export type AppTextProps = TextProps & {
  variant?: Variant;
  color?: string;
};

/** Texte de l'appli : police Plus Jakarta Sans et échelle typographique du prototype. */
export function AppText({ variant = 'body', color = colors.text, style, ...rest }: AppTextProps) {
  return <Text {...rest} style={[typeScale[variant], { color }, style]} />;
}
