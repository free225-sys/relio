import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner, TextField } from '@/components/form';
import { FormScroll } from '@/components/FormScroll';
import { Icon } from '@/components/Icon';
import { Keypad, KEYPAD_HEIGHT } from '@/components/Keypad';
import { Drawer, KeepInView, Reveal } from '@/components/Reveal';
import { useData, useQuery } from '@/data/DataProvider';
import type { TransactionKind } from '@/data/model';
import {
  DomainError,
  createTransaction,
  listAccounts,
  listCategories,
  updateTransaction,
  type TransactionRow,
} from '@/data/repo';
import { addDays, formatDayInput, parseDayInput, startOfDay } from '@/lib/dates';
import { formatAmount } from '@/lib/format';
import { accountStyle } from '@/theme/accounts';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

const TITLES: Record<TransactionKind, { create: string; edit: string; save: string }> = {
  expense: { create: 'Nouvelle dépense', edit: 'Modifier la dépense', save: 'Enregistrer la dépense' },
  income: { create: 'Nouveau revenu', edit: 'Modifier le revenu', save: 'Enregistrer le revenu' },
  transfer: { create: 'Transfert entre comptes', edit: 'Modifier le transfert', save: 'Enregistrer le transfert' },
};

type DateChoice = 'today' | 'yesterday' | 'other';

/** Saisie rapide d'une dépense, d'un revenu ou d'un transfert ; sert aussi à la modification. */
export function TransactionForm({ kind, existing }: { kind: TransactionKind; existing?: TransactionRow | null }) {
  const insets = useSafeAreaInsets();
  const { db, userId, newId, changed } = useData();
  const { data: accounts } = useQuery((d) => listAccounts(d));
  const { data: categories } = useQuery((d) => (kind === 'transfer' ? Promise.resolve([]) : listCategories(d, kind)), [kind]);

  const [amount, setAmount] = useState(existing ? String(existing.amount_minor) : '');
  const [categoryId, setCategoryId] = useState<string | null>(existing?.category_id ?? null);
  const [sourceChoice, setSourceId] = useState<string | null>(existing?.source_account_id ?? null);
  const [destChoice, setDestId] = useState<string | null>(existing?.destination_account_id ?? null);
  const [title, setTitle] = useState(existing?.merchant ?? existing?.title ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [more, setMore] = useState(!!existing && !!(existing.note || existing.merchant || existing.title));
  // Une seule partie au premier plan : le pavé du montant, ou les détails.
  const [pad, setPad] = useState(true);
  const [pickedDate, setPickedDate] = useState(false);
  const [dateChoice, setDateChoice] = useState<DateChoice>(existing ? 'other' : 'today');
  const [dateText, setDateText] = useState(existing ? formatDayInput(existing.occurred_at) : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Compte proposé par défaut : le premier de la liste (et le second pour un transfert).
  const firstId = accounts?.[0]?.id ?? null;
  const sourceId = sourceChoice ?? (existing || kind === 'income' ? null : firstId);
  const destId =
    destChoice ?? (existing || kind === 'expense' ? null : kind === 'income' ? firstId : (accounts?.find((a) => a.id !== sourceId)?.id ?? null));

  const value = Number(amount || '0');
  const occurredAt = useMemo(() => {
    const now = new Date();
    if (dateChoice === 'today') return now.toISOString();
    if (dateChoice === 'yesterday') return addDays(now, -1).toISOString();
    const d = parseDayInput(dateText);
    if (!d) return null;
    // Même jour que la transaction modifiée : on garde son heure exacte.
    if (existing && startOfDay(new Date(existing.occurred_at)).getTime() === startOfDay(d).getTime()) return existing.occurred_at;
    return d.toISOString();
  }, [dateChoice, dateText, existing]);

  const ready =
    value > 0 &&
    occurredAt !== null &&
    (kind === 'transfer' ? !!sourceId && !!destId && sourceId !== destId : !!categoryId && (kind === 'expense' ? !!sourceId : !!destId));

  const save = async () => {
    if (!db || !userId || !ready || !occurredAt) return;
    setBusy(true);
    setError(null);
    const fields = {
      amount_minor: value,
      category_id: kind === 'transfer' ? null : categoryId,
      source_account_id: kind === 'income' ? null : sourceId,
      destination_account_id: kind === 'expense' ? null : destId,
      merchant: kind === 'expense' ? title.trim() || null : null,
      title: kind === 'expense' ? null : title.trim() || null,
      note: note.trim() || null,
      occurred_at: occurredAt,
    };
    try {
      if (existing) await updateTransaction(db, existing.id, fields, newId);
      else await createTransaction(db, userId, { kind, ...fields }, newId);
      changed();
      router.back();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Enregistrement impossible.');
      setBusy(false);
    }
  };

  // Le pavé des montants cède sa place au clavier : sinon il recouvrirait les champs de détail.
  const typing = useKeyboardState((k) => k.isVisible);

  const openDetails = () => setPad(false);
  const editAmount = () => {
    Keyboard.dismiss();
    setPad(true);
  };
  const toggleDetails = () => {
    Keyboard.dismiss();
    setPad(more);
    setMore(!more);
  };
  const chooseDate = (choice: DateChoice) => {
    setPad(false);
    setPickedDate(choice === 'other');
    setDateChoice(choice);
  };

  const noAccount = accounts && accounts.length === 0;

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 12 }]}>
      <FormScroll contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header">
            {existing ? TITLES[kind].edit : TITLES[kind].create}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={() => router.back()} hitSlop={10}>
            <Icon name="close" />
          </Pressable>
        </View>

        <KeepInView trigger={amount}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Montant : ${formatAmount(value)} francs CFA`}
            accessibilityHint={pad ? undefined : 'Ouvre le pavé pour modifier le montant'}
            onPress={editAmount}
            style={styles.amountRow}>
            <AppText style={[styles.amount, { color: value ? colors.text : colors.placeholder }]}>{formatAmount(value)}</AppText>
            <AppText style={styles.currency}>FCFA</AppText>
            {!pad && <Icon name="edit" size={18} color={colors.textTertiary} />}
          </Pressable>
        </KeepInView>

        {noAccount && (
          <View style={styles.block}>
            <Banner tone="info" text="Ajoutez d’abord un compte (Wave, espèces…) pour enregistrer un mouvement." />
            <Button label="Ajouter un compte" variant="secondary" onPress={() => router.replace('/accounts')} />
          </View>
        )}

        {error && <Banner tone="error" text={error} />}

        {kind !== 'transfer' && (
          <Section label="Catégorie">
            <View style={styles.grid}>
              {categories?.map((c) => {
                const s = categoryStyle(c.icon_key);
                const on = c.id === categoryId;
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={c.name}
                    onPress={() => setCategoryId(c.id)}
                    style={styles.catCell}>
                    <View style={[styles.catIcon, { backgroundColor: on ? s.color : s.tint }]}>
                      <Icon name={s.icon} size={21} color={on ? colors.textOnPrimary : s.color} />
                    </View>
                    <AppText variant="caption" color={on ? colors.text : colors.textSecondary} numberOfLines={1} style={styles.catLabel}>
                      {c.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </Section>
        )}

        {kind !== 'income' && (
          <Section label={kind === 'transfer' ? 'Depuis' : 'Payé avec'}>
            <AccountChips accounts={accounts ?? []} value={sourceId} onChange={setSourceId} />
          </Section>
        )}
        {kind !== 'expense' && (
          <Section label={kind === 'transfer' ? 'Vers' : 'Reçu sur'}>
            <AccountChips accounts={(accounts ?? []).filter((a) => kind !== 'transfer' || a.id !== sourceId)} value={destId} onChange={setDestId} />
          </Section>
        )}

        <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={toggleDetails} style={styles.moreToggle}>
          <AppText variant="label" color={colors.textStrong}>
            Détails facultatifs
          </AppText>
          <Icon name={more ? 'expand-less' : 'expand-more'} color={colors.textTertiary} />
        </Pressable>
        {more && (
          <Reveal align="top" lead={50}>
            <View style={styles.chips}>
              {(
                [
                  ['today', 'Aujourd’hui'],
                  ['yesterday', 'Hier'],
                  ['other', 'Autre date'],
                ] as const
              ).map(([k, l]) => (
                <Chip key={k} label={l} on={dateChoice === k} onPress={() => chooseDate(k)} />
              ))}
            </View>
            {dateChoice === 'other' && (
              <TextField
                autoFocus={pickedDate}
                onFocus={openDetails}
                label="Date (JJ/MM/AAAA)"
                icon="event"
                placeholder="06/12/2026"
                keyboardType="numbers-and-punctuation"
                value={dateText}
                onChangeText={setDateText}
                error={dateText && !occurredAt ? 'Date invalide ou dans le futur.' : null}
              />
            )}
            <TextField
              label={kind === 'expense' ? 'Commerçant' : 'Libellé'}
              icon={kind === 'expense' ? 'storefront' : 'label'}
              placeholder={kind === 'expense' ? 'Carrefour, Yango…' : kind === 'income' ? 'Salaire de décembre…' : 'Recharge Wave…'}
              onFocus={openDetails}
              value={title}
              onChangeText={setTitle}
            />
            <TextField label="Note" icon="notes" placeholder="Facultatif" onFocus={openDetails} value={note} onChangeText={setNote} multiline />
          </Reveal>
        )}
      </FormScroll>

      <Drawer open={pad && !typing} height={KEYPAD_HEIGHT}>
        <Keypad value={amount} onChange={setAmount} />
      </Drawer>
      <Button label={busy ? 'Enregistrement…' : TITLES[kind].save} disabled={!ready} loading={busy} onPress={save} style={styles.save} />
    </View>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <AppText variant="label" color={colors.textSecondary}>
        {label}
      </AppText>
      {children}
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <AppText variant="label" color={on ? colors.textOnPrimary : colors.textStrong}>
        {label}
      </AppText>
    </Pressable>
  );
}

function AccountChips({
  accounts,
  value,
  onChange,
}: {
  accounts: { id: string; name: string; account_type: Parameters<typeof accountStyle>[0]; provider: string | null }[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <View style={styles.chips}>
      {accounts.map((a) => {
        const on = a.id === value;
        const s = accountStyle(a.account_type, a.provider);
        return (
          <Pressable
            key={a.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(a.id)}
            style={[styles.chip, styles.accountChip, on && styles.chipDark]}>
            <Icon name={s.icon} size={16} color={on ? colors.textOnPrimary : s.color} />
            <AppText variant="label" color={on ? colors.textOnPrimary : colors.textStrong}>
              {a.name}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.xl, paddingBottom: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, marginVertical: spacing.lg },
  amount: { fontFamily: fonts.bold, fontSize: 40, letterSpacing: -1.4 },
  currency: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textSecondary },
  block: { gap: 10, marginBottom: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  catCell: { width: '25%', alignItems: 'center', gap: 6, minHeight: 64 },
  catIcon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  catLabel: { maxWidth: '92%', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { minHeight: 40, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipDark: { backgroundColor: colors.text, borderColor: colors.text },
  accountChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  moreToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, marginBottom: 6 },
  save: { marginHorizontal: spacing.xl, marginTop: 8 },
});
