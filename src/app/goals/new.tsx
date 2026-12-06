import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner, TextField } from '@/components/form';
import { Icon } from '@/components/Icon';
import { useData, useQuery } from '@/data/DataProvider';
import { createGoal, getGoal, monthlyEffort, updateGoal } from '@/data/goals';
import { DomainError } from '@/data/repo';
import { formatDayInput, parseDayInput, toDateOnly } from '@/lib/dates';
import { formatAmount, formatMoney, parseAmountInput } from '@/lib/format';
import { GOAL_ICONS } from '@/theme/goals';
import { colors, spacing } from '@/theme/tokens';

export default function GoalFormScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { db, userId, newId, changed } = useData();
  const { data: existing } = useQuery((d) => (id ? getGoal(d, id) : Promise.resolve(null)), [id]);

  const [nameInput, setName] = useState<string | null>(null);
  const [targetInput, setTarget] = useState<string | null>(null);
  const [savedInput, setSaved] = useState('');
  const [dateInput, setDate] = useState<string | null>(null);
  const [iconInput, setIcon] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Valeurs dérivées : celles de l'objectif modifié tant que l'utilisateur n'a rien changé.
  const name = nameInput ?? existing?.name ?? '';
  const targetText = targetInput ?? (existing ? formatAmount(existing.target_minor) : '');
  const dateText = dateInput ?? (existing?.target_date ? formatDayInput(`${existing.target_date}T12:00:00`) : '');
  const icon = iconInput ?? existing?.icon_key ?? 'savings';

  const target = parseAmountInput(targetText);
  const already = id ? (existing?.saved ?? 0) : parseAmountInput(savedInput);
  const parsedDate = dateText ? parseDayInput(dateText, new Date(), true) : null;
  const dateError = dateText && (!parsedDate || toDateOnly(parsedDate) < toDateOnly(new Date())) ? 'Date invalide ou déjà passée.' : null;
  const effort = parsedDate && !dateError ? monthlyEffort(target - already, toDateOnly(parsedDate)) : null;
  const ready = !!name.trim() && target > 0 && !dateError && (id ? !!existing : true);

  const save = async () => {
    if (!db || !userId || !ready) return;
    setBusy(true);
    setError(null);
    const targetDate = parsedDate ? toDateOnly(parsedDate) : null;
    try {
      if (id) await updateGoal(db, id, { name, target_minor: target, target_date: targetDate, icon_key: icon }, newId);
      else await createGoal(db, userId, { name, target, targetDate, iconKey: icon, alreadySaved: already }, newId);
      changed();
      router.back();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Enregistrement impossible.');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.screen, { paddingBottom: insets.bottom + 12 }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header" style={styles.flex}>
            {id ? 'Modifier l’objectif' : 'Nouvel objectif'}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={() => router.back()} hitSlop={10}>
            <Icon name="close" />
          </Pressable>
        </View>

        <View style={styles.icons}>
          {GOAL_ICONS.map((g) => {
            const on = g.key === icon;
            return (
              <Pressable
                key={g.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={g.label}
                onPress={() => setIcon(g.key)}
                style={[styles.iconCell, { backgroundColor: on ? g.color : `${g.color}15` }]}>
                <Icon name={g.key} size={22} color={on ? colors.textOnPrimary : g.color} />
              </Pressable>
            );
          })}
        </View>

        <TextField label="Nom de l’objectif" icon="flag" placeholder="Moto, fonds d’urgence…" value={name} onChangeText={setName} maxLength={60} />
        <TextField
          label="Montant cible (FCFA)"
          icon="savings"
          placeholder="600 000"
          keyboardType="number-pad"
          value={targetText}
          onChangeText={(t) => setTarget(t ? formatAmount(parseAmountInput(t)) : '')}
        />
        {!id && (
          <TextField
            label="Déjà épargné (facultatif)"
            icon="account-balance-wallet"
            placeholder="0"
            keyboardType="number-pad"
            value={savedInput}
            onChangeText={(t) => setSaved(t ? formatAmount(parseAmountInput(t)) : '')}
          />
        )}
        <TextField
          label="Date cible (JJ/MM/AAAA, facultative)"
          icon="event"
          placeholder="30/06/2027"
          keyboardType="numbers-and-punctuation"
          value={dateText}
          onChangeText={setDate}
          error={dateError}
        />

        {effort !== null && effort > 0 && (
          <View style={styles.tip}>
            <Icon name="savings" size={18} color={colors.primary} />
            <AppText variant="caption" color={colors.primaryTintText} style={styles.flex}>
              Pour atteindre cet objectif, mettez environ {formatMoney(effort)} de côté chaque mois.
            </AppText>
          </View>
        )}
        {error && <Banner tone="error" text={error} />}
      </ScrollView>
      <Button label={busy ? 'Enregistrement…' : id ? 'Enregistrer' : 'Créer l’objectif'} disabled={!ready} loading={busy} onPress={save} style={styles.save} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: 14, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconCell: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', backgroundColor: colors.primaryTint, borderRadius: 14, padding: 13 },
  save: { marginHorizontal: spacing.xl, marginTop: 8 },
});
