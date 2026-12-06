import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useQuery } from '@/data/DataProvider';
import { listAccounts, listCategories } from '@/data/repo';
import { setTxFilters, useTxFilters } from '@/state/txFilters';
import { colors, radius, spacing } from '@/theme/tokens';

export default function FiltersScreen() {
  const f = useTxFilters();
  const { data: accounts } = useQuery((d) => listAccounts(d, { includeArchived: true }));
  const { data: categories } = useQuery((d) => listCategories(d));

  return (
    <View style={styles.sheet}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header">
            Filtres
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={() => router.back()} hitSlop={10}>
            <Icon name="close" />
          </Pressable>
        </View>
        <AppText variant="label" color={colors.textSecondary}>
          Compte
        </AppText>
        <View style={styles.chips}>
          <Chip label="Tous" on={!f.accountId} onPress={() => setTxFilters({ accountId: null })} />
          {accounts?.map((a) => (
            <Chip key={a.id} label={a.name} on={f.accountId === a.id} onPress={() => setTxFilters({ accountId: a.id })} />
          ))}
        </View>
        <AppText variant="label" color={colors.textSecondary}>
          Catégorie
        </AppText>
        <View style={styles.chips}>
          <Chip label="Toutes" on={!f.categoryId} onPress={() => setTxFilters({ categoryId: null })} />
          {categories?.map((c) => (
            <Chip key={c.id} label={c.name} on={f.categoryId === c.id} onPress={() => setTxFilters({ categoryId: c.id })} />
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label="Effacer"
          variant="secondary"
          style={styles.half}
          onPress={() => setTxFilters({ accountId: null, categoryId: null, kind: null, search: '' })}
        />
        <Button label="Voir les résultats" style={styles.half} onPress={() => router.back()} />
      </View>
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <AppText variant="label" color={on ? colors.textOnPrimary : colors.textStrong}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.xl, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { minHeight: 40, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  footer: { flexDirection: 'row', gap: 10, padding: spacing.xl, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  half: { flex: 1 },
});
