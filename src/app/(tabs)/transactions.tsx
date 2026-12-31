import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/page';
import { useQuery } from '@/data/DataProvider';
import type { TransactionKind } from '@/data/model';
import { listTransactions, periodTotals, type TransactionRow } from '@/data/repo';
import { dayKey, dayLabel, monthLabel, monthRange } from '@/lib/dates';
import { formatAmount, formatSigned } from '@/lib/format';
import { setTxFilters, shiftMonth, useTxFilters } from '@/state/txFilters';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts, minTouch, radius, spacing } from '@/theme/tokens';

const PAGE = 100;

const KINDS: [TransactionKind | null, string][] = [
  [null, 'Tout'],
  ['expense', 'Dépenses'],
  ['income', 'Revenus'],
  ['transfer', 'Transferts'],
];

function signedAmount(t: TransactionRow) {
  return t.kind === 'income' ? t.amount_minor : t.kind === 'expense' ? -t.amount_minor : 0;
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const f = useTxFilters();
  const range = monthRange(f.year, f.month);
  // Chargement progressif : 100 lignes, puis 100 de plus en arrivant en bas (téléphones modestes).
  const filterKey = [f.year, f.month, f.kind, f.accountId, f.categoryId, f.search].join('|');
  const [paging, setPaging] = useState({ key: filterKey, limit: PAGE });
  const limit = paging.key === filterKey ? paging.limit : PAGE;
  const { data: rows } = useQuery(
    (d) => listTransactions(d, { ...range, kind: f.kind ?? undefined, accountId: f.accountId ?? undefined, categoryId: f.categoryId ?? undefined, search: f.search, limit }),
    [filterKey, limit],
  );
  const loadMore = () => {
    if (rows && rows.length >= limit) setPaging({ key: filterKey, limit: limit + PAGE });
  };
  const { data: totals } = useQuery((d) => periodTotals(d, range.from, range.to), [f.year, f.month]);
  const advanced = !!f.accountId || !!f.categoryId;

  const sections = useMemo(() => {
    const groups = new Map<string, { title: string; total: number; data: TransactionRow[] }>();
    for (const t of rows ?? []) {
      const key = dayKey(t.occurred_at);
      const g = groups.get(key) ?? { title: dayLabel(t.occurred_at), total: 0, data: [] };
      g.data.push(t);
      g.total += signedAmount(t);
      groups.set(key, g);
    }
    return [...groups.values()];
  }, [rows]);

  return (
    <SectionList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}
      sections={sections}
      keyExtractor={(t) => t.id}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={
        <View style={styles.headerBlock}>
          <View style={styles.titleRow}>
            <AppText variant="title" accessibilityRole="header">
              Transactions
            </AppText>
            <View style={styles.month}>
              <Pressable accessibilityRole="button" accessibilityLabel="Mois précédent" onPress={() => shiftMonth(-1)} hitSlop={8}>
                <Icon name="chevron-left" color={colors.textStrong} />
              </Pressable>
              <AppText variant="label" color={colors.textStrong}>
                {monthLabel(f.year, f.month)}
              </AppText>
              <Pressable accessibilityRole="button" accessibilityLabel="Mois suivant" onPress={() => shiftMonth(1)} hitSlop={8}>
                <Icon name="chevron-right" color={colors.textStrong} />
              </Pressable>
            </View>
          </View>
          <View style={styles.totals}>
            <View style={styles.totalCard}>
              <AppText variant="caption" color={colors.textSecondary}>
                Revenus
              </AppText>
              <AppText style={[styles.totalValue, { color: colors.positive }]}>{formatSigned(totals?.income ?? 0)}</AppText>
            </View>
            <View style={styles.totalCard}>
              <AppText variant="caption" color={colors.textSecondary}>
                Dépenses
              </AppText>
              <AppText style={styles.totalValue}>{formatSigned(-(totals?.expense ?? 0))}</AppText>
            </View>
          </View>
          <View style={styles.search}>
            <Icon name="search" size={19} color={colors.textTertiary} />
            <TextInput
              value={f.search}
              onChangeText={(search) => setTxFilters({ search })}
              placeholder="Rechercher une transaction"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Rechercher une transaction"
              style={styles.searchInput}
            />
          </View>
          <View style={styles.filters}>
            {KINDS.map(([k, l]) => (
              <Pressable
                key={l}
                accessibilityRole="radio"
                accessibilityState={{ selected: f.kind === k }}
                onPress={() => setTxFilters({ kind: k })}
                style={[styles.chip, f.kind === k && styles.chipOn]}>
                <AppText variant="label" color={f.kind === k ? colors.textOnPrimary : colors.textStrong}>
                  {l}
                </AppText>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Filtres avancés"
              onPress={() => router.push('/transactions/filters')}
              style={[styles.tune, advanced && styles.chipOn]}>
              <Icon name="tune" size={18} color={advanced ? colors.textOnPrimary : colors.textStrong} />
            </Pressable>
          </View>
          <SyncBadge />
        </View>
      }
      renderSectionHeader={({ section }) => (
        <View style={styles.dayHeader}>
          <AppText variant="label" color={colors.textSecondary}>
            {section.title}
          </AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {formatSigned(section.total)} FCFA
          </AppText>
        </View>
      )}
      renderItem={({ item: t, index, section }) => {
        const s = categoryStyle(t.category_icon, t.kind);
        const sub =
          t.kind === 'transfer'
            ? `${t.source_name ?? '?'} → ${t.destination_name ?? '?'}`
            : `${t.category_name ?? ''} · ${t.kind === 'expense' ? t.source_name : t.destination_name}`;
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: t.id } })}
            style={({ pressed }) => [
              styles.item,
              index === 0 && styles.first,
              index === section.data.length - 1 && styles.last,
              pressed && { backgroundColor: colors.surfaceMuted },
            ]}>
            <View style={[styles.icon, { backgroundColor: s.tint }]}>
              <Icon name={s.icon} size={19} color={s.color} />
            </View>
            <View style={styles.itemText}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {t.merchant || t.title || t.category_name || 'Transfert'}
              </AppText>
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                {sub}
              </AppText>
            </View>
            <AppText variant="bodyStrong" color={t.kind === 'income' ? colors.positive : colors.text}>
              {t.kind === 'transfer' ? formatAmount(t.amount_minor) : formatSigned(signedAmount(t))}
            </AppText>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        rows ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name={f.search || f.kind || advanced ? 'search-off' : 'receipt-long'} size={30} color={colors.textTertiary} />
            </View>
            <AppText variant="bodyStrong">{f.search || f.kind || advanced ? 'Aucun résultat' : 'Aucune transaction ce mois-ci'}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {f.search || f.kind || advanced ? 'Essayez un autre mot-clé ou filtre.' : 'Appuyez sur + pour enregistrer une dépense.'}
            </AppText>
          </View>
        ) : (
          <SkeletonList count={5} height={62} />
        )
      }
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      initialNumToRender={12}
      windowSize={7}
      ListFooterComponent={<View style={{ height: 24 }} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl },
  headerBlock: { gap: 12, marginBottom: 6 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  month: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 6, minHeight: 36 },
  totals: { flexDirection: 'row', gap: 10 },
  totalCard: { flex: 1, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 4 },
  totalValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, minHeight: 46 },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, color: colors.text, minHeight: 44 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  chip: { minHeight: 38, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  tune: { marginLeft: 'auto', width: minTouch, height: 38, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 14, paddingBottom: 7, paddingHorizontal: 3 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, paddingHorizontal: 14, minHeight: 62, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border },
  first: { borderTopWidth: 1, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  last: { borderBottomWidth: 1, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  icon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, minWidth: 0, gap: 2 },
  empty: { alignItems: 'center', paddingVertical: 46, gap: 6 },
  emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.track, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
