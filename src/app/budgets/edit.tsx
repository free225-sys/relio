import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner } from '@/components/form';
import { Icon } from '@/components/Icon';
import { Keypad } from '@/components/Keypad';
import { alertThreshold, deleteBudget, listBudgets, saveBudget, THRESHOLD_CHOICES, DEFAULT_THRESHOLD } from '@/data/budgets';
import { useData, useQuery } from '@/data/DataProvider';
import { DomainError, listCategories } from '@/data/repo';
import { monthLabel } from '@/lib/dates';
import { formatAmount } from '@/lib/format';
import { categoryStyle } from '@/theme/categories';
import { FormScroll } from '@/components/FormScroll';
import { KeepInView } from '@/components/Reveal';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

const GLOBAL = 'global';

export default function BudgetEditScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ year?: string; month?: string; category?: string }>();
  const now = new Date();
  const year = Number(params.year ?? now.getFullYear());
  const month = Number(params.month ?? now.getMonth());
  const { db, userId, newId, changed } = useData();
  const { data: budgets } = useQuery((d) => listBudgets(d, year, month), [year, month]);
  const { data: categories } = useQuery((d) => listCategories(d, 'expense'));

  const [picked, setPicked] = useState<string | null>(null);
  const [amountInput, setAmount] = useState<string | null>(null);
  const [thresholdInput, setThreshold] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const key = params.category ?? picked; // 'global', un identifiant de catégorie, ou null tant que rien n'est choisi
  const categoryId = key === GLOBAL ? null : key;
  const existing = key ? budgets?.find((b) => (b.category_id ?? GLOBAL) === key) : undefined;
  const category = categories?.find((c) => c.id === categoryId);
  const taken = new Set((budgets ?? []).map((b) => b.category_id ?? GLOBAL));

  const amount = amountInput ?? (existing ? String(existing.limit_minor) : '');
  const threshold = thresholdInput ?? (existing ? alertThreshold(existing) : DEFAULT_THRESHOLD);
  const value = Number(amount || '0');
  const ready = !!key && value > 0;

  const title = !key ? 'Nouveau budget' : key === GLOBAL ? 'Budget global' : `Budget ${category?.name ?? ''}`.trim();

  const save = async () => {
    if (!db || !userId || !ready) return;
    setBusy(true);
    setError(null);
    try {
      await saveBudget(db, userId, { categoryId, year, month, limit: value, threshold }, newId);
      changed();
      router.back();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Enregistrement impossible.');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!db || !existing) return;
    setBusy(true);
    await deleteBudget(db, existing.id, newId);
    changed();
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 12 }]}>
      <FormScroll contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.flex}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              Limite mensuelle · {monthLabel(year, month)}
            </AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={() => router.back()} hitSlop={10}>
            <Icon name="close" />
          </Pressable>
        </View>

        {!params.category && (
          <View style={styles.block}>
            <AppText variant="label" color={colors.textSecondary}>
              Catégorie
            </AppText>
            <View style={styles.grid}>
              <CategoryCell
                label="Global"
                icon="donut-small"
                color={colors.primary}
                tint={colors.primaryTint}
                on={key === GLOBAL}
                hint={taken.has(GLOBAL) ? 'déjà défini' : undefined}
                onPress={() => setPicked(GLOBAL)}
              />
              {categories?.map((c) => {
                const s = categoryStyle(c.icon_key);
                return (
                  <CategoryCell
                    key={c.id}
                    label={c.name}
                    icon={s.icon}
                    color={s.color}
                    tint={s.tint}
                    on={key === c.id}
                    hint={taken.has(c.id) ? 'déjà défini' : undefined}
                    onPress={() => setPicked(c.id)}
                  />
                );
              })}
            </View>
          </View>
        )}

        <KeepInView trigger={`${key}|${amount}`}>
          <View style={styles.amountRow} accessibilityLabel={`Limite : ${formatAmount(value)} francs CFA`}>
            <AppText style={[styles.amount, { color: value ? colors.text : colors.placeholder }]}>{formatAmount(value)}</AppText>
            <AppText style={styles.currency}>FCFA</AppText>
          </View>
        </KeepInView>
        {existing && !params.category && (
          <AppText variant="caption" color={colors.textSecondary}>
            Ce budget existe déjà : l’enregistrer remplacera sa limite.
          </AppText>
        )}
        {key === GLOBAL && (
          <AppText variant="caption" color={colors.textSecondary}>
            Sans plafond global, RELIO additionne vos budgets par catégorie.
          </AppText>
        )}

        <View style={styles.block}>
          <AppText variant="label" color={colors.textSecondary}>
            Me prévenir à
          </AppText>
          <View style={styles.thresholds}>
            {THRESHOLD_CHOICES.map((t) => {
              const on = t === threshold;
              return (
                <Pressable
                  key={t}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${t} pour cent`}
                  onPress={() => setThreshold(t)}
                  style={[styles.threshold, on && styles.thresholdOn]}>
                  <AppText variant="label" color={on ? colors.textOnPrimary : colors.textStrong}>
                    {t} %
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {error && <Banner tone="error" text={error} />}
        {existing && params.category && <Button label="Supprimer ce budget" variant="danger" disabled={busy} onPress={remove} />}
      </FormScroll>

      <Keypad value={amount} onChange={setAmount} />
      <Button label={busy ? 'Enregistrement…' : 'Enregistrer le budget'} disabled={!ready} loading={busy} onPress={save} style={styles.save} />
    </View>
  );
}

function CategoryCell({
  label,
  icon,
  color,
  tint,
  on,
  hint,
  onPress,
}: {
  label: string;
  icon: ReturnType<typeof categoryStyle>['icon'];
  color: string;
  tint: string;
  on: boolean;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={hint ? `${label}, ${hint}` : label} onPress={onPress} style={styles.cell}>
      <View style={[styles.cellIcon, { backgroundColor: on ? color : tint }]}>
        <Icon name={icon} size={21} color={on ? colors.textOnPrimary : color} />
      </View>
      <AppText variant="caption" color={on ? colors.text : colors.textSecondary} numberOfLines={1} style={styles.cellLabel}>
        {label}
      </AppText>
      {hint && <View style={styles.cellDot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1, gap: 3 },
  block: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  cell: { width: '25%', alignItems: 'center', gap: 6 },
  cellIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cellLabel: { maxWidth: '92%' },
  cellDot: { position: 'absolute', top: 0, right: '22%', width: 9, height: 9, borderRadius: 5, backgroundColor: colors.warning, borderWidth: 1.5, borderColor: colors.surface },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 7, paddingBottom: 12, borderBottomWidth: 1.5, borderBottomColor: colors.primary },
  amount: { fontFamily: fonts.bold, fontSize: 32, letterSpacing: -1 },
  currency: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textSecondary },
  thresholds: { flexDirection: 'row', gap: 8 },
  threshold: { flex: 1, minHeight: 46, borderRadius: radius.md - 2, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' },
  thresholdOn: { backgroundColor: colors.primary },
  save: { marginHorizontal: spacing.xl, marginTop: 8 },
});
