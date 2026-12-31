import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Bar, STATUS_LABEL, statusColor } from '@/components/Bar';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { budgetOverview, copyPreviousBudgets, type BudgetLine } from '@/data/budgets';
import { useData, useQuery } from '@/data/DataProvider';
import { monthLabel } from '@/lib/dates';
import { formatAmount } from '@/lib/format';
import { useTxFilters } from '@/state/txFilters';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

function openEditor(year: number, month: number, categoryId?: string | null) {
  router.push({ pathname: '/budgets/edit', params: { year: String(year), month: String(month), ...(categoryId !== undefined ? { category: categoryId ?? 'global' } : {}) } });
}

export default function BudgetsScreen() {
  const insets = useSafeAreaInsets();
  const { db, userId, newId, changed } = useData();
  const { year, month } = useTxFilters();
  const { data: o } = useQuery((d) => budgetOverview(d, year, month), [year, month]);
  const [copying, setCopying] = useState(false);
  const prev = new Date(year, month - 1, 1);
  const empty = o && o.lines.length === 0 && !o.global;

  const copy = async () => {
    if (!db || !userId) return;
    setCopying(true);
    try {
      await copyPreviousBudgets(db, userId, year, month, newId);
      changed();
    } finally {
      setCopying(false);
    }
  };

  const g = o?.global;
  const alertsText =
    o && o.alerts > 0
      ? `${o.alerts} budget${o.alerts > 1 ? 's' : ''} ${o.alerts > 1 ? 'ont' : 'a'} atteint le seuil d’alerte ou ${o.alerts > 1 ? 'sont dépassés' : 'est dépassé'}.`
      : null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header">
          Budgets
        </AppText>
        <MonthSwitcher />
      </View>

      {!o && <SkeletonList count={3} height={96} />}
      {g && (
        <Pressable accessibilityRole="button" accessibilityHint="Modifier le budget global" onPress={() => openEditor(year, month, null)} style={styles.hero}>
          <View style={styles.heroHead}>
            <AppText variant="label" color="rgba(255,255,255,0.75)">
              Budget mensuel global
            </AppText>
            <Icon name="edit" size={16} color="rgba(255,255,255,0.75)" />
          </View>
          <View style={styles.heroAmount}>
            <AppText style={styles.heroValue}>{formatAmount(Math.abs(g.limit - g.spent))}</AppText>
            <AppText style={styles.heroUnit}>{g.spent > g.limit ? 'FCFA de dépassement' : 'FCFA restants'}</AppText>
          </View>
          <Bar pct={g.pct} color={g.status === 'depasse' ? '#F2A99A' : g.status === 'attention' ? '#EDB65A' : colors.accent} track="rgba(255,255,255,0.18)" height={9} />
          <View style={styles.between}>
            <AppText variant="caption" color="rgba(255,255,255,0.75)">
              {formatAmount(g.spent)} dépensés · {g.pct} %
            </AppText>
            <AppText variant="caption" color="rgba(255,255,255,0.75)">
              {formatAmount(g.limit)} FCFA
            </AppText>
          </View>
          {!g.explicit && (
            <AppText variant="caption" color="rgba(255,255,255,0.6)">
              Somme des budgets par catégorie. Touchez pour fixer un plafond global.
            </AppText>
          )}
        </Pressable>
      )}

      {alertsText && (
        <View style={styles.warn} accessibilityRole="alert">
          <Icon name="warning-amber" size={18} color={colors.warning} />
          <AppText variant="caption" color={colors.warningText} style={styles.flex}>
            {alertsText}
          </AppText>
        </View>
      )}

      {empty && (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Icon name="donut-small" size={30} color={colors.primary} />
          </View>
          <AppText variant="heading">Aucun budget pour {monthLabel(year, month).toLowerCase()}</AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.center}>
            Fixez une limite par catégorie (alimentation, transport…) ou un plafond global. RELIO vous prévient quand vous approchez de la limite.
          </AppText>
          {o.previousMonthHasBudgets && (
            <Button
              label={`Reprendre les budgets de ${monthLabel(prev.getFullYear(), prev.getMonth()).toLowerCase()}`}
              variant="secondary"
              loading={copying}
              onPress={copy}
              style={styles.stretch}
            />
          )}
        </View>
      )}

      {o && o.lines.length > 0 && (
        <AppText variant="label" color={colors.textSecondary} style={styles.section}>
          Par catégorie
        </AppText>
      )}
      {o?.lines.map((l) => (
        <BudgetRow key={l.id} line={l} onPress={() => openEditor(year, month, l.category_id)} />
      ))}

      <Pressable accessibilityRole="button" onPress={() => openEditor(year, month)} style={({ pressed }) => [styles.create, pressed && { opacity: 0.7 }]}>
        <Icon name="add" size={19} color={colors.primary} />
        <AppText variant="label" color={colors.primary}>
          Créer un budget
        </AppText>
      </Pressable>
      {o && !empty && o.previousMonthHasBudgets && (
        <Pressable accessibilityRole="button" onPress={copy} disabled={copying} hitSlop={6} style={styles.copyLink}>
          <AppText variant="caption" color={colors.textSecondary}>
            {copying ? 'Copie…' : `Ajouter les budgets manquants de ${monthLabel(prev.getFullYear(), prev.getMonth()).toLowerCase()}`}
          </AppText>
        </Pressable>
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function BudgetRow({ line: l, onPress }: { line: BudgetLine; onPress: () => void }) {
  const s = categoryStyle(l.icon_key);
  const c = statusColor(l.status);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${l.name} : ${formatAmount(l.spent)} sur ${formatAmount(l.limit)} francs CFA, ${l.pct} %, ${STATUS_LABEL[l.status]}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={styles.rowHead}>
        <View style={[styles.rowIcon, { backgroundColor: s.tint }]}>
          <Icon name={s.icon} size={18} color={s.color} />
        </View>
        <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>
          {l.name}
        </AppText>
        <View style={[styles.status, { backgroundColor: `${c}14` }]}>
          <AppText variant="caption" color={c} style={styles.statusText}>
            {STATUS_LABEL[l.status]}
          </AppText>
        </View>
      </View>
      <Bar pct={l.pct} color={c} height={8} />
      <View style={styles.between}>
        <AppText variant="caption" color={colors.textStrong}>
          {formatAmount(l.spent)} / {formatAmount(l.limit)} FCFA
        </AppText>
        <AppText variant="caption" color={c} style={styles.statusText}>
          {l.pct} %
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, gap: 13 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { borderRadius: radius.xl, padding: 20, backgroundColor: colors.primaryDark, gap: 10 },
  heroHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroAmount: { flexDirection: 'row', alignItems: 'baseline', gap: 7, flexWrap: 'wrap' },
  heroValue: { fontFamily: fonts.bold, fontSize: 30, letterSpacing: -1, color: '#FFFFFF' },
  heroUnit: { fontFamily: fonts.semibold, fontSize: 13, color: 'rgba(255,255,255,0.65)' },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.warningTint, borderWidth: 1, borderColor: 'rgba(180,116,28,0.2)', borderRadius: radius.md, padding: 12 },
  flex: { flex: 1 },
  section: { paddingHorizontal: 3, paddingTop: 4 },
  row: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 15, gap: 10 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  status: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontFamily: fonts.bold },
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 52, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(18,21,19,0.35)', backgroundColor: colors.primaryTint },
  copyLink: { alignSelf: 'center', paddingVertical: 6 },
  emptyCard: { alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 22 },
  emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: 6 },
});
