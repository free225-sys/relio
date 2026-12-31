import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Bar } from '@/components/Bar';
import { Button } from '@/components/Button';
import { Banner, TextField } from '@/components/form';
import { Icon } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { useData, useQuery } from '@/data/DataProvider';
import { addContribution, deleteContribution, deleteGoal, getGoal, listContributions, updateGoal } from '@/data/goals';
import { DomainError } from '@/data/repo';
import { dayLabel, longDate } from '@/lib/dates';
import { formatAmount, formatMoney, formatSigned, parseAmountInput } from '@/lib/format';
import { goalStyle } from '@/theme/goals';
import { Reveal } from '@/components/Reveal';
import { colors, fonts, radius } from '@/theme/tokens';

type Mode = 'deposit' | 'withdraw' | null;

export default function GoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, userId, newId, changed } = useData();
  const { data: g } = useQuery((d) => getGoal(d, id), [id]);
  const { data: history } = useQuery((d) => listContributions(d, id), [id]);
  const [mode, setMode] = useState<Mode>(null);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (g === null) {
    return (
      <Page title="Objectif">
        <Banner tone="info" text="Cet objectif n’existe plus." />
      </Page>
    );
  }
  if (!g)
    return (
      <Page title="Objectif">
        <SkeletonList count={3} height={120} />
      </Page>
    );

  const s = goalStyle(g.icon_key);
  const amount = parseAmountInput(amountText);

  const open = (m: Mode) => {
    setMode(m);
    setAmountText('');
    setNote('');
    setError(null);
  };

  const submit = async () => {
    if (!db || !userId || !mode || amount <= 0) return;
    setBusy(true);
    setError(null);
    try {
      await addContribution(db, userId, g.id, { amount: mode === 'deposit' ? amount : -amount, note }, newId);
      changed();
      setMode(null);
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };

  const removeEntry = (cId: string, value: number) =>
    Alert.alert(value > 0 ? 'Supprimer ce versement ?' : 'Supprimer ce retrait ?', `${formatSigned(value)} FCFA`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (!db) return;
          try {
            await deleteContribution(db, cId, newId);
            changed();
          } catch (e) {
            Alert.alert('Suppression impossible', e instanceof DomainError ? e.message : 'Réessayez.');
          }
        },
      },
    ]);

  const removeGoal = () =>
    Alert.alert('Supprimer cet objectif ?', 'L’objectif et son historique disparaîtront. Vos comptes ne changent pas.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (!db) return;
          await deleteGoal(db, g.id, newId);
          changed();
          router.back();
        },
      },
    ]);

  const toggleDone = async () => {
    if (!db) return;
    await updateGoal(db, g.id, { is_completed: g.is_completed ? 0 : 1 }, newId);
    changed();
  };

  return (
    <Page
      title={g.name}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Modifier l’objectif"
          onPress={() => router.push({ pathname: '/goals/new', params: { id: g.id } })}
          style={styles.edit}>
          <Icon name="edit" size={19} />
        </Pressable>
      }>
      <Card style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: s.tint }]}>
          <Icon name={g.reached ? 'emoji-events' : s.icon} size={26} color={s.color} />
        </View>
        <AppText style={styles.saved}>{formatMoney(g.saved)}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          épargnés sur {formatMoney(g.target_minor)}
        </AppText>
        <View style={styles.barWrap}>
          <Bar pct={g.pct} color={g.reached ? colors.positive : s.color} height={10} />
        </View>
        {g.reached ? (
          <View style={styles.reached}>
            <Icon name="check-circle" size={18} color={colors.positive} />
            <AppText variant="label" color={colors.positive}>
              Objectif atteint, bravo !
            </AppText>
          </View>
        ) : (
          <AppText variant="label" color={colors.textStrong}>
            Reste {formatMoney(g.remaining)} · {g.pct} %
          </AppText>
        )}
      </Card>

      {!g.reached && (
        <Card style={styles.facts}>
          <Fact icon="event" label="Date cible" value={g.target_date ? longDate(g.target_date) : 'Aucune'} warn={g.late} />
          {g.monthly !== null && <Fact icon="savings" label="Effort mensuel suggéré" value={formatMoney(g.monthly)} />}
          {g.late && (
            <AppText variant="caption" color={colors.warningText}>
              La date cible est passée. Modifiez-la pour recalculer l’effort mensuel.
            </AppText>
          )}
        </Card>
      )}

      {mode ? (
        <Reveal key={mode}>
          <Card style={styles.entry}>
            <AppText variant="heading">{mode === 'deposit' ? 'Nouveau versement' : 'Nouveau retrait'}</AppText>
            <TextField
              label="Montant (FCFA)"
              icon={mode === 'deposit' ? 'add-circle-outline' : 'remove-circle-outline'}
              placeholder="50 000"
              keyboardType="number-pad"
              autoFocus
              value={amountText}
              onChangeText={(t) => setAmountText(t ? formatAmount(parseAmountInput(t)) : '')}
            />
            <TextField label="Note (facultative)" icon="notes" placeholder={mode === 'deposit' ? 'Prime, tontine…' : 'Réparation…'} value={note} onChangeText={setNote} />
            {error && <Banner tone="error" text={error} />}
            <View style={styles.row}>
              <Button label="Annuler" variant="secondary" style={styles.half} onPress={() => setMode(null)} />
              <Button label="Enregistrer" style={styles.half} disabled={amount <= 0} loading={busy} onPress={submit} />
            </View>
          </Card>
        </Reveal>
      ) : (
        <View style={styles.row}>
          <Button label="Verser" style={styles.half} onPress={() => open('deposit')} />
          <Button label="Retirer" variant="secondary" style={styles.half} disabled={g.saved <= 0} onPress={() => open('withdraw')} />
        </View>
      )}

      <AppText variant="label" color={colors.textSecondary} style={styles.section}>
        Historique
      </AppText>
      <Card style={styles.list}>
        {history && history.length === 0 && (
          <AppText variant="caption" color={colors.textSecondary} style={styles.emptyList}>
            Aucun versement pour l’instant.
          </AppText>
        )}
        {history?.map((c, i) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityHint="Appui long pour supprimer"
            onLongPress={() => removeEntry(c.id, c.amount_minor)}
            style={[styles.item, i < history.length - 1 && styles.divider]}>
            <View style={[styles.itemIcon, { backgroundColor: c.amount_minor > 0 ? colors.positiveTint : colors.warningTint }]}>
              <Icon name={c.amount_minor > 0 ? 'south-west' : 'north-east'} size={17} color={c.amount_minor > 0 ? colors.positive : colors.warningText} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{c.note || (c.amount_minor > 0 ? 'Versement' : 'Retrait')}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                {dayLabel(c.contributed_at)}
              </AppText>
            </View>
            <AppText variant="bodyStrong" color={c.amount_minor > 0 ? colors.positive : colors.text}>
              {formatSigned(c.amount_minor)}
            </AppText>
          </Pressable>
        ))}
      </Card>
      {history && history.length > 0 && (
        <AppText variant="caption" color={colors.textSecondary} style={styles.hint}>
          Appui long sur une ligne pour la supprimer.
        </AppText>
      )}

      {g.saved >= g.target_minor ? null : (
        <Button label={g.is_completed ? 'Reprendre l’objectif' : 'Marquer comme atteint'} variant="ghost" onPress={toggleDone} />
      )}
      <Button label="Supprimer l’objectif" variant="danger" onPress={removeGoal} />
    </Page>
  );
}

function Fact({ icon, label, value, warn = false }: { icon: 'event' | 'savings'; label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} color={warn ? colors.warningText : colors.textTertiary} />
      <AppText variant="caption" color={colors.textSecondary} style={styles.flex}>
        {label}
      </AppText>
      <AppText variant="label" color={warn ? colors.warningText : colors.text}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  edit: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: 6, paddingVertical: 22 },
  icon: { width: 56, height: 56, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  saved: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -1, color: colors.text },
  barWrap: { alignSelf: 'stretch', marginVertical: 8 },
  reached: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  facts: { gap: 10 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entry: { gap: 12 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  section: { paddingHorizontal: 3, paddingTop: 4 },
  list: { paddingVertical: 4 },
  emptyList: { paddingVertical: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  itemIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  hint: { textAlign: 'center' },
});
