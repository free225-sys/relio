import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { monthLabel } from '@/lib/dates';
import { shiftMonth, useTxFilters } from '@/state/txFilters';
import { colors, radius } from '@/theme/tokens';

/** Mois affiché, partagé entre l'accueil, les transactions et les budgets. */
export function MonthSwitcher({ wide = false }: { wide?: boolean }) {
  const { year, month } = useTxFilters();
  return (
    <View style={[styles.row, wide && styles.wide]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mois précédent" onPress={() => shiftMonth(-1)} hitSlop={8} style={styles.arrow}>
        <Icon name="chevron-left" color={colors.textStrong} />
      </Pressable>
      <AppText variant="label" color={colors.text} style={wide ? styles.labelWide : undefined} accessibilityLiveRegion="polite">
        {monthLabel(year, month)}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel="Mois suivant" onPress={() => shiftMonth(1)} hitSlop={8} style={styles.arrow}>
        <Icon name="chevron-right" color={colors.textStrong} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 4, minHeight: 38 },
  wide: { alignSelf: 'stretch' },
  labelWide: { flex: 1, textAlign: 'center' },
  arrow: { width: 32, height: 34, alignItems: 'center', justifyContent: 'center' },
});
