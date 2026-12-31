import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Bar } from '@/components/Bar';
import { Chip } from '@/components/Chip';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { PERIODS, analyse, axisLabels, lastMonths, series, type Bucket, type Period } from '@/data/analytics';
import { monthInsight } from '@/data/budgets';
import { useQuery } from '@/data/DataProvider';
import { formatAmount, formatMoney, formatSigned } from '@/lib/format';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts } from '@/theme/tokens';

const INCOME_COLOR = colors.accent;

export default function AnalyticsScreen() {
  const [period, setPeriod] = useState<Period>('30j');
  const now = new Date();
  const { data: a } = useQuery((d) => analyse(d, period), [period]);
  const { data: trend } = useQuery((d) => series(d, period), [period]);
  const { data: months } = useQuery((d) => lastMonths(d, 4));
  const { data: insight } = useQuery((d) => monthInsight(d, now.getFullYear(), now.getMonth()));
  const p = PERIODS.find((x) => x.key === period)!;

  return (
    <Page title="Analyse">
      <View style={styles.chips}>
        {PERIODS.map((x) => (
          <Chip key={x.key} label={x.label} on={x.key === period} onPress={() => setPeriod(x.key)} />
        ))}
      </View>

      {!a && <SkeletonList count={3} height={120} />}
      <View style={styles.grid}>
        <Tile label="Total dépensé" value={formatAmount(a?.spent ?? 0)} />
        <Tile label="Moyenne / jour" value={formatAmount(a?.avgPerDay ?? 0)} />
        <Tile label="Plus grosse catégorie" value={a?.topCategory ? a.topCategory.name : '—'} sub={a?.topCategory ? `${a.topCategory.pct} % des dépenses` : undefined} />
        <Tile
          label="Plus grosse dépense"
          value={a?.biggest ? formatAmount(a.biggest.amount_minor) : '—'}
          sub={a?.biggest ? (a.biggest.merchant ?? a.biggest.title ?? a.biggest.category_name ?? undefined) : undefined}
          onPress={a?.biggest ? () => router.push({ pathname: '/transactions/[id]', params: { id: a.biggest!.id } }) : undefined}
        />
      </View>

      <Card style={styles.card}>
        <View style={styles.head}>
          <AppText variant="heading">Tendance des dépenses</AppText>
          {a?.changePct != null && <ChangeChip pct={a.changePct} />}
        </View>
        <AppText variant="caption" color={colors.textSecondary}>
          {a?.changePct != null
            ? `${Math.abs(a.changePct)} % ${a.changePct > 0 ? 'de plus' : 'de moins'} que ${p.long} (${formatMoney(a.previousSpent)}).`
            : `Pas de dépenses sur ${p.long} pour comparer.`}
        </AppText>
        {trend && <Bars data={trend} keys={['expense']} />}
      </Card>

      <Card style={styles.card}>
        <AppText variant="heading">Revenus et dépenses</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          4 derniers mois
        </AppText>
        {months && <Bars data={months} keys={['income', 'expense']} tall showValues />}
        <View style={styles.legend}>
          <Legend color={INCOME_COLOR} label="Revenus" />
          <Legend color={colors.primary} label="Dépenses" />
        </View>
      </Card>

      <Card style={styles.card}>
        <AppText variant="heading">Répartition par catégorie</AppText>
        {a && a.categories.length === 0 && (
          <AppText variant="caption" color={colors.textSecondary}>
            Aucune dépense sur la période.
          </AppText>
        )}
        {a?.categories.map((c) => {
          const s = categoryStyle(c.icon_key);
          const pct = a.spent > 0 ? Math.round((c.spent / a.spent) * 100) : 0;
          return (
            <View key={c.category_id} style={styles.cat}>
              <View style={styles.catHead}>
                <View style={[styles.catIcon, { backgroundColor: s.tint }]}>
                  <Icon name={s.icon} size={16} color={s.color} />
                </View>
                <AppText variant="label" style={styles.flex} numberOfLines={1}>
                  {c.name}
                </AppText>
                <AppText variant="label">{formatAmount(c.spent)}</AppText>
                <AppText variant="caption" color={colors.textSecondary} style={styles.catPct}>
                  {pct} %
                </AppText>
              </View>
              <Bar pct={pct} color={s.color} height={6} />
            </View>
          );
        })}
      </Card>

      <Card style={styles.card}>
        <AppText variant="heading">Flux de trésorerie</AppText>
        <Flow icon="south-west" label="Revenus" value={formatSigned(a?.income ?? 0)} color={colors.positive} />
        <Flow icon="north-east" label="Dépenses" value={formatSigned(-(a?.spent ?? 0))} color={colors.text} />
        <View style={styles.sep} />
        <Flow icon="account-balance-wallet" label="Épargne nette" value={formatSigned(a?.net ?? 0)} color={(a?.net ?? 0) < 0 ? colors.danger : colors.positive} strong />
        <AppText variant="caption" color={colors.textSecondary}>
          {a?.savingsRate != null
            ? a.savingsRate >= 0
              ? `Vous avez gardé ${a.savingsRate} % de vos revenus.`
              : 'Vos dépenses ont dépassé vos revenus sur la période.'
            : 'Aucun revenu enregistré sur la période.'}
          {a && a.goalsSaved !== 0 ? ` ${formatMoney(Math.abs(a.goalsSaved))} ${a.goalsSaved > 0 ? 'mis de côté' : 'retirés'} sur vos objectifs.` : ''}
        </AppText>
      </Card>

      {insight && (
        <View style={styles.insight}>
          <View style={styles.insightIcon}>
            <Icon name="lightbulb-outline" size={19} color={colors.accent} />
          </View>
          <AppText style={styles.insightText}>{insight}</AppText>
        </View>
      )}
    </Page>
  );
}

function Tile({ label, value, sub, onPress }: { label: string; value: string; sub?: string; onPress?: () => void }) {
  const body = (
    <>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      {sub ? (
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
          {sub}
        </AppText>
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={styles.tile}>{body}</View>
  );
}

function ChangeChip({ pct }: { pct: number }) {
  const up = pct > 0;
  return (
    <View style={[styles.change, { backgroundColor: up ? colors.warningTint : colors.positiveTint }]}>
      <Icon name={up ? 'trending-up' : 'trending-down'} size={15} color={up ? colors.warningText : colors.positive} />
      <AppText variant="caption" color={up ? colors.warningText : colors.positive} style={styles.bold}>
        {Math.abs(pct)} %
      </AppText>
    </View>
  );
}

/** Barres verticales simples ; une ou deux séries par groupe. */
function Bars({ data, keys, tall = false, showValues = false }: { data: Bucket[]; keys: ('income' | 'expense')[]; tall?: boolean; showValues?: boolean }) {
  const max = Math.max(1, ...data.flatMap((b) => keys.map((k) => b[k])));
  const height = tall ? 140 : 96;
  const axis = axisLabels(data.map((b) => b.label));
  const grouped = axis.length < data.length;
  return (
    <View accessibilityLabel={data.map((b) => `${b.label} : ${keys.map((k) => `${k === 'income' ? 'revenus' : 'dépenses'} ${formatAmount(b[k])}`).join(', ')}`).join(' ; ')}>
      <View style={[styles.bars, { height }]}>
        {data.map((b, i) => (
          <View key={i} style={styles.group}>
            {keys.map((k) => (
              <View
                key={k}
                style={[styles.bar, { height: `${Math.max(b[k] > 0 ? 3 : 0, (b[k] / max) * 100)}%`, backgroundColor: k === 'income' ? INCOME_COLOR : colors.primary }]}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={[styles.labels, grouped && styles.labelsGrouped]}>
        {axis.map((l, i) => (
          <AppText key={i} variant="caption" color={colors.textSecondary} style={[styles.label, grouped && { flex: l.span, textAlign: 'left' }]} numberOfLines={1}>
            {l.label}
          </AppText>
        ))}
      </View>
      {showValues && (
        <View style={styles.labels}>
          {data.map((b, i) => (
            <AppText key={i} variant="caption" color={colors.text} style={[styles.label, styles.bold]} numberOfLines={1} adjustsFontSizeToFit>
              {formatSigned(b.income - b.expense)}
            </AppText>
          ))}
        </View>
      )}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
    </View>
  );
}

function Flow({ icon, label, value, color, strong = false }: { icon: IconName; label: string; value: string; color: string; strong?: boolean }) {
  return (
    <View style={styles.flow}>
      <Icon name={icon} size={18} color={colors.textTertiary} />
      <AppText variant={strong ? 'bodyStrong' : 'body'} style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="bodyStrong" color={color}>
        {value} FCFA
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 13, gap: 4 },
  tileValue: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  card: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  bold: { fontFamily: fonts.bold },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginTop: 6 },
  group: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, height: '100%' },
  bar: { flex: 1, maxWidth: 26, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labels: { flexDirection: 'row', gap: 3, marginTop: 5 },
  labelsGrouped: { gap: 0 },
  label: { flex: 1, textAlign: 'center', fontSize: 10.5 },
  legend: { flexDirection: 'row', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  cat: { gap: 6 },
  catHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  catIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  catPct: { width: 36, textAlign: 'right' },
  flex: { flex: 1, minWidth: 0 },
  flow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 30 },
  sep: { height: 1, backgroundColor: colors.border },
  insight: { backgroundColor: colors.text, borderRadius: 20, padding: 17, flexDirection: 'row', gap: 13, alignItems: 'flex-start' },
  insightIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: 'rgba(76,201,141,0.16)', alignItems: 'center', justifyContent: 'center' },
  insightText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 20, color: 'rgba(255,255,255,0.92)' },
});
