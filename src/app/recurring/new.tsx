import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Banner, TextField } from '@/components/form';
import { Icon } from '@/components/Icon';
import { useData, useQuery } from '@/data/DataProvider';
import type { Frequency } from '@/data/model';
import { FREQUENCY_LABEL, createRecurring, deleteRecurring, getRecurring, setRecurringActive, updateRecurring } from '@/data/recurring';
import { DomainError, getTransaction, listAccounts, listCategories } from '@/data/repo';
import { formatDayInput, parseDayInput } from '@/lib/dates';
import { formatAmount, parseAmountInput } from '@/lib/format';
import { categoryStyle } from '@/theme/categories';
import { colors, spacing } from '@/theme/tokens';

const FREQS: Frequency[] = ['weekly', 'monthly', 'yearly'];

/** Création, modification, ou création à partir d'une transaction (`from`). */
export default function RecurringFormScreen() {
  const insets = useSafeAreaInsets();
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const { db, userId, newId, changed } = useData();
  const { data: existing } = useQuery((d) => (id ? getRecurring(d, id) : Promise.resolve(null)), [id]);
  const { data: source } = useQuery((d) => (from ? getTransaction(d, from) : Promise.resolve(null)), [from]);
  const { data: accounts } = useQuery((d) => listAccounts(d));

  // Valeurs de départ : le paiement modifié, sinon la transaction source.
  const base = existing
    ? { kind: existing.kind, title: existing.title, amount: existing.amount_minor, account: existing.account_id, category: existing.category_id, frequency: existing.frequency, due: existing.next_due_at }
    : source && source.kind !== 'transfer'
      ? {
          kind: source.kind,
          title: source.merchant ?? source.title ?? source.category_name ?? '',
          amount: source.amount_minor,
          account: (source.kind === 'expense' ? source.source_account_id : source.destination_account_id) ?? null,
          category: source.category_id,
          frequency: 'monthly' as Frequency,
          due: nextMonthSameDay(source.occurred_at),
        }
      : null;

  const [kindInput, setKind] = useState<'expense' | 'income' | null>(null);
  const [titleInput, setTitle] = useState<string | null>(null);
  const [amountInput, setAmount] = useState<string | null>(null);
  const [accountInput, setAccount] = useState<string | null>(null);
  const [categoryInput, setCategory] = useState<string | null>(null);
  const [freqInput, setFreq] = useState<Frequency | null>(null);
  const [dueInput, setDue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const kind = kindInput ?? base?.kind ?? 'expense';
  const title = titleInput ?? base?.title ?? '';
  const amountText = amountInput ?? (base ? formatAmount(base.amount) : '');
  const accountId = accountInput ?? base?.account ?? accounts?.[0]?.id ?? null;
  const categoryId = categoryInput ?? (base && base.kind === kind ? base.category : null);
  // Une catégorie choisie pour l'autre sens est ignorée (le serveur la refuserait).
  const frequency = freqInput ?? base?.frequency ?? 'monthly';
  const dueText = dueInput ?? (base ? formatDayInput(base.due) : formatDayInput(new Date().toISOString()));

  const { data: categories } = useQuery((d) => listCategories(d, kind), [kind]);
  const amount = parseAmountInput(amountText);
  const dueDate = parseDayInput(dueText, new Date(), true);
  const ready = !!title.trim() && amount > 0 && !!accountId && !!categoryId && !!dueDate;

  const save = async () => {
    if (!db || !userId || !ready || !accountId || !categoryId || !dueDate) return;
    setBusy(true);
    setError(null);
    const input = { kind, title, amount, accountId, categoryId, frequency, firstDue: new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate(), 9).toISOString() };
    try {
      if (id) await updateRecurring(db, id, input, newId);
      else await createRecurring(db, userId, input, newId);
      changed();
      router.back();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Enregistrement impossible.');
      setBusy(false);
    }
  };

  const toggleActive = async (active: boolean) => {
    if (!db || !existing) return;
    await setRecurringActive(db, existing.id, active, newId);
    changed();
  };

  const remove = () =>
    Alert.alert('Supprimer ce paiement récurrent ?', 'Les transactions déjà enregistrées restent dans votre historique.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (!db || !existing) return;
          await deleteRecurring(db, existing.id, newId);
          changed();
          router.back();
        },
      },
    ]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.screen, { paddingBottom: insets.bottom + 12 }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header" style={styles.flex}>
            {id ? 'Paiement récurrent' : 'Nouveau paiement récurrent'}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={() => router.back()} hitSlop={10}>
            <Icon name="close" />
          </Pressable>
        </View>

        <View style={styles.chips}>
          {(['expense', 'income'] as const).map((k) => (
            <Chip
              key={k}
              label={k === 'expense' ? 'Dépense' : 'Revenu'}
              on={kind === k}
              onPress={() => {
                setKind(k);
                setCategory(null);
              }}
            />
          ))}
        </View>

        <TextField label="Libellé" icon="label" placeholder={kind === 'expense' ? 'Loyer, Canal+, tontine…' : 'Salaire, loyer perçu…'} value={title} onChangeText={setTitle} maxLength={60} />
        <TextField
          label="Montant (FCFA)"
          icon="payments"
          placeholder="150 000"
          keyboardType="number-pad"
          value={amountText}
          onChangeText={(t) => setAmount(t ? formatAmount(parseAmountInput(t)) : '')}
        />

        <Section label="Fréquence">
          <View style={styles.chips}>
            {FREQS.map((f) => (
              <Chip key={f} label={FREQUENCY_LABEL[f]} on={frequency === f} onPress={() => setFreq(f)} />
            ))}
          </View>
        </Section>

        <TextField
          label={id ? 'Prochaine échéance (JJ/MM/AAAA)' : 'Première échéance (JJ/MM/AAAA)'}
          icon="event"
          keyboardType="numbers-and-punctuation"
          value={dueText}
          onChangeText={setDue}
          error={dueText && !dueDate ? 'Date invalide.' : null}
        />

        <Section label="Catégorie">
          <View style={styles.chips}>
            {categories?.map((c) => (
              <Chip key={c.id} label={c.name} icon={categoryStyle(c.icon_key).icon} on={categoryId === c.id} onPress={() => setCategory(c.id)} />
            ))}
          </View>
        </Section>

        <Section label={kind === 'expense' ? 'Payé avec' : 'Reçu sur'}>
          <View style={styles.chips}>
            {accounts?.map((a) => (
              <Chip key={a.id} label={a.name} on={accountId === a.id} onPress={() => setAccount(a.id)} />
            ))}
          </View>
          {accounts && accounts.length === 0 && <Banner tone="info" text="Ajoutez d’abord un compte." />}
        </Section>

        <View style={styles.note}>
          <Icon name="info-outline" size={17} color={colors.primary} />
          <AppText variant="caption" color={colors.primaryTintText} style={styles.flex}>
            À l’échéance, RELIO vous propose la transaction sur l’accueil. Rien n’est enregistré sans votre confirmation.
          </AppText>
        </View>

        {existing && (
          <View style={styles.activeRow}>
            <AppText variant="bodyStrong" style={styles.flex}>
              Actif
            </AppText>
            <Switch
              accessibilityLabel="Paiement actif"
              value={!!existing.is_active}
              onValueChange={toggleActive}
              trackColor={{ true: colors.primary, false: colors.disabled }}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
        {error && <Banner tone="error" text={error} />}
        {existing && <Button label="Supprimer ce paiement" variant="danger" onPress={remove} />}
      </ScrollView>
      <Button label={busy ? 'Enregistrement…' : 'Enregistrer'} disabled={!ready} loading={busy} onPress={save} style={styles.save} />
    </KeyboardAvoidingView>
  );
}

function nextMonthSameDay(iso: string): string {
  const d = new Date(iso);
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1, 9);
  n.setDate(Math.min(d.getDate(), new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()));
  return n.toISOString();
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="label" color={colors.textSecondary}>
        {label}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: 14, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { gap: 9 },
  note: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', backgroundColor: colors.primaryTint, borderRadius: 14, padding: 12 },
  activeRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  save: { marginHorizontal: spacing.xl, marginTop: 8 },
});
