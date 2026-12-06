import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { colors, radius } from '@/theme/tokens';

/** Puce de choix (radio). */
export function Chip({ label, on, onPress, icon }: { label: string; on: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.on]}>
      {icon && <Icon name={icon} size={16} color={on ? colors.textOnPrimary : colors.textStrong} />}
      <AppText variant="label" color={on ? colors.textOnPrimary : colors.textStrong}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 14 },
  on: { backgroundColor: colors.text, borderColor: colors.text },
});
