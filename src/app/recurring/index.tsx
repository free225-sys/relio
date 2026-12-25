import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { DueList } from '@/components/DueList';
import { Icon } from '@/components/Icon';
import { Card, Page, SyncBadge } from '@/components/page';
import { useQuery } from '@/data/DataProvider';
import { FREQUENCY_LABEL, dueRecurring, listRecurring, monthlyTotals, type RecurringRow } from '@/data/recurring';
import { longDate } from '@/lib/dates';
import { formatAmount, formatMoney, formatSigned } from '@/lib/format';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts } from '@/theme/tokens';

export default function RecurringScreen() {
  const { data: rows } = useQuery((d) => listRecurring(d));
  const { data: due } = useQuery((d) => dueRecurring(d));
  const totals = monthlyTotals(rows ?? []);

  return (
    <Page title="Paiements récurrents">
      <Card style={styles.total}>
        <AppText variant="label" color={colors.textSecondary}>
          Total mensuel récurrent
        </AppText>
        <AppText style={styles.totalValue}>
          {formatAmount(totals.expense)} <AppText style={styles.unit}>FCFA de dépenses</AppText>
        </AppText>
        {totals.income > 0 && (
          <AppText variant="caption" color={colors.primary}>
            + {formatMoney(totals.income)} de revenus réguliers
          </AppText>
        )}
        <AppText variant="caption" color={colors.textSecondary}>
          Équivalent par mois des paiements actifs (hebdomadaires × 52 / 12, annuels / 12).
        </AppText>
      </Card>
      <SyncBadge />
      {due && due.length > 0 && <DueList items={due} />}

      {rows && rows.length > 0 && (
        <AppText variant="label" color={colors.textSecondary} style={styles.section}>
          Tous les paiements
        </AppText>
      )}
      {!rows && <SkeletonList count={3} height={70} />}
      {rows?.map((r) => (
        <RecurringItem key={r.id} r={r} />
      ))}
      {rows && rows.length === 0 && (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="event-repeat" size={30} color={colors.primary} />
          </View>
          <AppText variant="heading">Aucun paiement récurrent</AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.center}>
            Loyer, abonnements, tontine, salaire… RELIO vous les rappelle à l’échéance et les enregistre en un geste.
          </AppText>
        </View>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.push('/recurring/new')} style={({ pressed }) => [styles.create, pressed && { opacity: 0.7 }]}>
        <Icon name="add" size={19} color={colors.primary} />
        <AppText variant="label" color={colors.primary}>
          Nouveau paiement récurrent
        </AppText>
      </Pressable>
    </Page>
  );
}

function RecurringItem({ r }: { r: RecurringRow }) {
  const s = categoryStyle(r.category_icon, r.kind);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/recurring/new', params: { id: r.id } })}
      style={({ pressed }) => [styles.item, !r.is_active && styles.inactive, pressed && { opacity: 0.7 }]}>
      <View style={[styles.icon, { backgroundColor: s.tint }]}>
        <Icon name={s.icon} size={20} color={s.color} />
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {r.title}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
          {r.is_active ? `Prochain · ${longDate(r.next_due_at)}` : 'En pause'} · {r.account_name}
        </AppText>
      </View>
      <View style={styles.right}>
        <AppText variant="bodyStrong" color={r.kind === 'income' ? colors.primary : colors.text}>
          {formatSigned(r.kind === 'income' ? r.amount_minor : -r.amount_minor)}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {FREQUENCY_LABEL[r.frequency]}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  total: { gap: 5 },
  totalValue: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: colors.text },
  unit: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary, letterSpacing: 0 },
  section: { paddingHorizontal: 3, paddingTop: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 15 },
  inactive: { opacity: 0.6 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  right: { alignItems: 'flex-end', gap: 3 },
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 52, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(77,91,122,0.35)', backgroundColor: colors.primaryTint },
  empty: { alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 22 },
  emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
});
