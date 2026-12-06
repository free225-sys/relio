import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import type { IconName } from '@/theme/catalog';
import { colors } from '@/theme/tokens';

export type { IconName };

/**
 * Icônes Material. Le prototype utilise Material Symbols Rounded ; les noms
 * sont les mêmes, écrits avec des tirets (`receipt_long` → `receipt-long`).
 */
export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialIcons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />;
}
