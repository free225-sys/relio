import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Bar, statusColor } from '@/components/Bar';
import { Button } from '@/components/Button';
import { DueList } from '@/components/DueList';
import { Icon } from '@/components/Icon';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { SyncBadge } from '@/components/page';
import { budgetOverview, monthBounds, monthInsight, spendingByCategory, spendingTrend } from '@/data/budgets';
import { useQuery } from '@/data/DataProvider';
import { unreadCount } from '@/data/notify';
import { dueRecurring } from '@/data/recurring';
import { listAccounts, listTransactions, periodTotals, type TransactionRow } from '@/data/repo';
import { formatAmount, formatSigned, HIDDEN_AMOUNT } from '@/lib/format';
import { setHidden, useHiddenAmounts } from '@/state/privacy';
import { useTxFilters } from '@/state/txFilters';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

const TOP = 4;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { fullName } = useAuth();
  const { year, month } = useTxFilters();
  const hidden = useHiddenAmounts();
  const { from, to } = monthBounds(year, month);

  const { data: accounts } = useQuery((d) => listAccounts(d));
  const { data: totals } = useQuery((d) => periodTotals(d, from, to), [from, to]);
  const { data: trend } = useQuery((d) => spendingTrend(d, year, month), [year, month]);
  const { data: overview } = useQuery((d) => budgetOverview(d, year, month), [year, month]);
  const { data: cats } = useQuery((d) => spendingByCategory(d, from, to), [from, to]);
  const { data: insight } = useQuery((d) => monthInsight(d, year, month), [year, month]);
  const { data: recent } = useQuery((d) => listTransactions(d, { limit: 5 }));
  const { data: due } = useQuery((d) => dueRecurring(d));
  const { data: unread } = useQuery((d) => unreadCount(d));

  const money = (v: number) => (hidden ? HIDDEN_AMOUNT : formatAmount(v));
  const available = (accounts ?? []).reduce((s, a) => s + a.balance_minor, 0);
  const spent = totals?.expense ?? 0;
  const noAccount = accounts && accounts.length === 0;
  const catTotal = (cats ?? []).reduce((s, c) => s + c.spent, 0);
  const top = (cats ?? []).slice(0, TOP);
  const others = catTotal - top.reduce((s, c) => s + c.spent, 0);
  const global = overview?.global ?? null;
  const firstName = fullName?.trim().split(/\s+/)[0];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.header}>
        <View style={styles.hello}>
          <AppText variant="label" color={colors.textSecondary}>
            Bonjour{firstName ? ',' : ''}
          </AppText>
          <AppText style={styles.name} numberOfLines={1} accessibilityRole="header">
            {firstName ?? 'Bienvenue'}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread ? `Notifications, ${unread} non lue${unread > 1 ? 's' : ''}` : 'Notifications'}
          onPress={() => router.push('/notifications')}
          style={styles.squareBtn}>
          <Icon name="notifications-none" />
          {!!unread && <View style={styles.bellDot} />}
        </Pressable>
      </View>

      <MonthSwitcher wide />

      <View style={styles.hero}>
        <View style={styles.heroGlow} />
        <View style={styles.heroTop}>
          <AppText variant="label" color="rgba(255,255,255,0.75)">
            Disponible
          </AppText>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: hidden }}
            accessibilityLabel="Masquer les montants"
            onPress={() => setHidden(!hidden)}
            hitSlop={8}
            style={styles.eye}>
            <Icon name={hidden ? 'visibility-off' : 'visibility'} size={18} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={styles.heroAmount} accessibilityLabel={hidden ? 'Solde masqué' : `Disponible : ${formatAmount(available)} francs CFA`}>
          <AppText style={styles.heroValue} adjustsFontSizeToFit numberOfLines={1}>
            {available < 0 && !hidden ? '−' : ''}
            {accounts ? money(available) : '…'}
          </AppText>
          <AppText style={styles.heroCurrency}>FCFA</AppText>
        </View>
        <View style={styles.heroStats}>
          <HeroStat icon="south-west" iconColor={colors.accent} label="Revenus du mois" value={money(totals?.income ?? 0)} />
          <HeroStat icon="north-east" iconColor="#E6E7E4" label="Dépenses du mois" value={money(spent)} />
        </View>
      </View>

      <SyncBadge />

      {accounts === null ? (
        <SkeletonList count={4} height={110} />
      ) : (
        <>
      {due && due.length > 0 && <DueList items={due} />}

      {noAccount && (
        <View style={styles.card}>
          <AppText variant="heading">Commencez par vos comptes</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            Ajoutez Wave, Orange Money, vos espèces ou votre banque avec leur solde actuel. RELIO calcule ensuite tout le reste.
          </AppText>
          <Button label="Ajouter un compte" onPress={() => router.push('/accounts')} style={styles.cardBtn} />
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View>
            <AppText variant="label" color={colors.textSecondary}>
              Dépenses ce mois
            </AppText>
            <AppText style={styles.bigValue}>
              {money(spent)} <AppText style={styles.unit}>FCFA</AppText>
            </AppText>
          </View>
          {trend?.changePct != null && !hidden && <TrendChip pct={trend.changePct} />}
        </View>
        <AppText variant="caption" color={colors.textSecondary}>
          {trend?.changePct != null ? 'par rapport au mois dernier, à la même date' : 'Pas encore de comparaison avec le mois dernier'}
        </AppText>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <AppText variant="heading">Budget mensuel</AppText>
          <LinkText label={global ? 'Gérer' : 'Créer'} onPress={() => router.push(global ? '/budgets' : '/budgets/edit')} />
        </View>
        {global ? (
          <>
            <AppText style={styles.budgetLine}>
              {money(global.spent)} <AppText style={styles.unit}>/ {money(global.limit)} FCFA</AppText>
            </AppText>
            <Bar pct={global.pct} color={statusColor(global.status)} />
            <View style={styles.between}>
              <AppText variant="caption" color={colors.textSecondary}>
                {global.pct} % utilisé
              </AppText>
              <AppText variant="caption" color={global.spent > global.limit ? colors.danger : colors.primary}>
                {global.spent > global.limit ? `Dépassé de ${money(global.spent - global.limit)}` : `Reste ${money(global.limit - global.spent)}`} FCFA
              </AppText>
            </View>
          </>
        ) : (
          <AppText variant="caption" color={colors.textSecondary}>
            Fixez une limite pour le mois et suivez ce qu’il vous reste à dépenser.
          </AppText>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <AppText variant="heading">Où va votre argent ?</AppText>
          <LinkText label="Analyse" onPress={() => router.push('/analytics')} />
        </View>
        {catTotal > 0 ? (
          <>
            <View style={styles.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {top.map((c) => (
                <View key={c.category_id} style={{ flex: c.spent, backgroundColor: categoryStyle(c.icon_key).color }} />
              ))}
              {others > 0 && <View style={{ flex: others, backgroundColor: colors.divider }} />}
            </View>
            {top.map((c) => {
              const s = categoryStyle(c.icon_key);
              return (
                <View key={c.category_id} style={styles.catRow}>
                  <View style={[styles.dot, { backgroundColor: s.color }]} />
                  <AppText variant="label" color={colors.textStrong} style={styles.catName} numberOfLines={1}>
                    {c.name}
                  </AppText>
                  <AppText variant="label">{money(c.spent)}</AppText>
                  <AppText variant="caption" color={colors.textSecondary} style={styles.catPct}>
                    {Math.round((c.spent / catTotal) * 100)} %
                  </AppText>
                </View>
              );
            })}
          </>
        ) : (
          <AppText variant="caption" color={colors.textSecondary}>
            Aucune dépense enregistrée ce mois-ci.
          </AppText>
        )}
      </View>

      {insight && (
        <View style={styles.insight}>
          <View style={styles.insightIcon}>
            <Icon name="lightbulb-outline" size={19} color={colors.accent} />
          </View>
          <View style={styles.insightBody}>
            <AppText style={styles.insightText}>{hidden ? insight.replace(/[\d   ]+FCFA/g, `${HIDDEN_AMOUNT} FCFA`) : insight}</AppText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/budgets')} style={styles.insightBtn}>
              <AppText variant="caption" color="#FFFFFF">
                Voir les budgets
              </AppText>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <AppText variant="heading">Transactions récentes</AppText>
          <LinkText label="Tout voir" onPress={() => router.navigate('/transactions')} />
        </View>
        {recent && recent.length === 0 && (
          <AppText variant="caption" color={colors.textSecondary}>
            Appuyez sur + pour enregistrer votre première dépense.
          </AppText>
        )}
        {recent?.map((t, i) => (
          <RecentRow key={t.id} t={t} hidden={hidden} last={i === recent.length - 1} />
        ))}
      </View>
        </>
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function HeroStat({ icon, iconColor, label, value }: { icon: 'south-west' | 'north-east'; iconColor: string; label: string; value: string }) {
  return (
    <View style={styles.heroStat}>
      <View style={styles.heroStatLabel}>
        <Icon name={icon} size={14} color={iconColor} />
        <AppText variant="caption" color="rgba(255,255,255,0.7)">
          {label}
        </AppText>
      </View>
      <AppText style={styles.heroStatValue} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

function TrendChip({ pct }: { pct: number }) {
  const up = pct > 0;
  return (
    <View style={[styles.trend, { backgroundColor: up ? colors.warningTint : colors.positiveTint }]} accessibilityLabel={`${up ? 'Hausse' : 'Baisse'} de ${Math.abs(pct)} %`}>
      <Icon name={up ? 'trending-up' : 'trending-down'} size={15} color={up ? colors.warningText : colors.primary} />
      <AppText variant="caption" color={up ? colors.warningText : colors.primary} style={styles.trendText}>
        {Math.abs(pct)} %
      </AppText>
    </View>
  );
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={10}>
      <AppText variant="label" color={colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

function RecentRow({ t, hidden, last }: { t: TransactionRow; hidden: boolean; last: boolean }) {
  const s = categoryStyle(t.category_icon, t.kind);
  const signed = t.kind === 'income' ? t.amount_minor : t.kind === 'expense' ? -t.amount_minor : 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: t.id } })}
      style={({ pressed }) => [styles.recent, !last && styles.divider, pressed && { opacity: 0.6 }]}>
      <View style={[styles.recentIcon, { backgroundColor: s.tint }]}>
        <Icon name={s.icon} size={19} color={s.color} />
      </View>
      <View style={styles.recentText}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {t.merchant || t.title || t.category_name || 'Transfert'}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
          {t.kind === 'transfer' ? `${t.source_name ?? '?'} → ${t.destination_name ?? '?'}` : (t.category_name ?? '')}
        </AppText>
      </View>
      <AppText variant="bodyStrong" color={t.kind === 'income' ? colors.primary : colors.text}>
        {t.kind === 'transfer' ? (hidden ? HIDDEN_AMOUNT : formatAmount(t.amount_minor)) : formatSigned(signed, { hidden })}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hello: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.4, color: colors.text },
  squareBtn: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  bellDot: { position: 'absolute', top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.surface },
  hero: { borderRadius: radius.xl, padding: 20, backgroundColor: colors.primaryDark, overflow: 'hidden' },
  heroGlow: { position: 'absolute', top: -58, right: -38, width: 168, height: 168, borderRadius: 84, backgroundColor: 'rgba(132,144,172,0.10)' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eye: { width: 36, height: 36, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  heroAmount: { flexDirection: 'row', alignItems: 'baseline', gap: 7, marginTop: 6 },
  heroValue: { fontFamily: fonts.bold, fontSize: 36, letterSpacing: -1.2, color: '#FFFFFF', flexShrink: 1 },
  heroCurrency: { fontFamily: fonts.semibold, fontSize: 14, color: 'rgba(255,255,255,0.6)' },
  heroStats: { flexDirection: 'row', gap: 10, marginTop: 18 },
  heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: 12 },
  heroStatLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroStatValue: { fontFamily: fonts.bold, fontSize: 15, color: '#FFFFFF', marginTop: 5 },
  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 17, gap: 8 },
  cardBtn: { marginTop: 6 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  bigValue: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.7, color: colors.text, marginTop: 3 },
  unit: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textSecondary, letterSpacing: 0 },
  budgetLine: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.6, color: colors.text },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  trendText: { fontFamily: fonts.bold },
  stack: { flexDirection: 'row', height: 12, borderRadius: 999, overflow: 'hidden', gap: 2, marginVertical: 4 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 24 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  catName: { flex: 1 },
  catPct: { width: 36, textAlign: 'right' },
  insight: { backgroundColor: colors.text, borderRadius: 20, padding: 17, flexDirection: 'row', gap: 13 },
  insightIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: 'rgba(132,144,172,0.16)', alignItems: 'center', justifyContent: 'center' },
  insightBody: { flex: 1, alignItems: 'flex-start' },
  insightText: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 20, color: 'rgba(255,255,255,0.92)' },
  insightBtn: { marginTop: 10, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 9, paddingHorizontal: 13, minHeight: 36, justifyContent: 'center' },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  recentIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  recentText: { flex: 1, minWidth: 0, gap: 2 },
});
