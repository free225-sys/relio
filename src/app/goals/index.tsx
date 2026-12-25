import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Bar } from '@/components/Bar';
import { Icon } from '@/components/Icon';
import { Page, SyncBadge } from '@/components/page';
import { useQuery } from '@/data/DataProvider';
import { listGoals, type GoalView } from '@/data/goals';
import { longDate } from '@/lib/dates';
import { formatAmount, formatMoney } from '@/lib/format';
import { goalStyle } from '@/theme/goals';
import { colors, fonts, radius } from '@/theme/tokens';

export default function GoalsScreen() {
  const { data: goals } = useQuery((d) => listGoals(d));
  const total = (goals ?? []).reduce((s, g) => s + g.saved, 0);

  return (
    <Page title="Objectifs">
      <AppText variant="caption" color={colors.textSecondary}>
        Un objectif rend l’épargne plus concrète. Notez ce que vous mettez de côté, à votre rythme : les soldes de vos comptes ne changent pas.
      </AppText>
      {goals && goals.length > 0 && (
        <View style={styles.total}>
          <AppText variant="label" color="rgba(255,255,255,0.75)">
            Épargné sur vos objectifs
          </AppText>
          <AppText style={styles.totalValue}>{formatMoney(total)}</AppText>
        </View>
      )}
      <SyncBadge />
      {!goals && <SkeletonList count={2} height={130} />}
      {goals?.map((g) => (
        <GoalCard key={g.id} g={g} />
      ))}
      {goals && goals.length === 0 && (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="savings" size={30} color={colors.primary} />
          </View>
          <AppText variant="heading">Aucun objectif pour l’instant</AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.center}>
            Une moto, un fonds d’urgence, la rentrée scolaire… Fixez un montant et une date, RELIO calcule l’effort mensuel.
          </AppText>
        </View>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.push('/goals/new')} style={({ pressed }) => [styles.create, pressed && { opacity: 0.7 }]}>
        <Icon name="add" size={19} color={colors.primary} />
        <AppText variant="label" color={colors.primary}>
          Créer un objectif
        </AppText>
      </Pressable>
    </Page>
  );
}

function GoalCard({ g }: { g: GoalView }) {
  const s = goalStyle(g.icon_key);
  const color = g.reached ? colors.primary : g.late ? colors.warningText : s.color;
  const sub = g.reached
    ? 'Objectif atteint'
    : g.target_date
      ? `${g.late ? 'Échéance dépassée' : 'Échéance'} · ${longDate(g.target_date)}`
      : 'Sans date cible';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${g.name} : ${formatAmount(g.saved)} sur ${formatAmount(g.target_minor)} francs CFA, ${g.pct} %. ${sub}`}
      onPress={() => router.push({ pathname: '/goals/[id]', params: { id: g.id } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: s.tint }]}>
          <Icon name={g.reached ? 'emoji-events' : s.icon} size={21} color={s.color} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {g.name}
          </AppText>
          <AppText variant="caption" color={g.late ? colors.warningText : colors.textSecondary}>
            {sub}
          </AppText>
        </View>
        <AppText style={[styles.pct, { color }]}>{g.pct} %</AppText>
      </View>
      <Bar pct={g.pct} color={color} height={9} />
      <View style={styles.between}>
        <AppText variant="label">{formatAmount(g.saved)} FCFA</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          sur {formatAmount(g.target_minor)} FCFA
        </AppText>
      </View>
      {g.monthly !== null && (
        <AppText variant="caption" color={colors.primaryTintText}>
          Environ {formatMoney(g.monthly)} par mois pour tenir la date
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  total: { backgroundColor: colors.primaryDark, borderRadius: radius.xl, padding: 18, gap: 4 },
  totalValue: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: '#FFFFFF' },
  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 17, gap: 11 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  pct: { fontFamily: fonts.bold, fontSize: 17 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 52, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(77,91,122,0.35)', backgroundColor: colors.primaryTint },
  empty: { alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 22 },
  emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
});
