import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Button } from '@/components/Button';
import { Banner, TextField } from '@/components/form';
import { FormScroll } from '@/components/FormScroll';
import { Icon } from '@/components/Icon';
import { Card, Page, Row, SyncBadge } from '@/components/page';
import { useData, useQuery } from '@/data/DataProvider';
import type { AccountType } from '@/data/model';
import { DomainError, createAccount, listAccounts } from '@/data/repo';
import { formatAmount, formatMoney } from '@/lib/format';
import { ACCOUNT_PRESETS, ACCOUNT_TYPE_LABELS, accountStyle } from '@/theme/accounts';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export default function AccountsScreen() {
  const { data: accounts } = useQuery(listAccounts);
  const [adding, setAdding] = useState(false);
  const total = (accounts ?? []).reduce((s, a) => s + a.balance_minor, 0);

  return (
    <Page title="Mes comptes">
      <Card>
        <AppText variant="caption" color={colors.textSecondary}>
          Solde total
        </AppText>
        <AppText style={styles.total}>{formatMoney(total)}</AppText>
      </Card>
      <SyncBadge />
      {!accounts && <SkeletonList count={3} height={60} />}
      {accounts && accounts.length === 0 && (
        <Banner tone="info" text="Ajoutez vos comptes (Wave, espèces, banque…) avec leur solde actuel pour commencer." />
      )}
      {accounts && accounts.length > 0 && (
        <Card style={styles.list}>
          {accounts.map((a, i) => {
            const s = accountStyle(a.account_type, a.provider);
            return (
              <Row
                key={a.id}
                icon={s.icon}
                tint={s.tint}
                color={s.color}
                title={a.name}
                subtitle={ACCOUNT_TYPE_LABELS[a.account_type]}
                last={i === accounts.length - 1}
                onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: a.id } })}
                right={
                  <AppText variant="bodyStrong" color={a.balance_minor < 0 ? colors.danger : colors.text}>
                    {a.balance_minor < 0 ? '−' : ''}
                    {formatAmount(a.balance_minor)}
                  </AppText>
                }
              />
            );
          })}
        </Card>
      )}
      <View style={styles.note}>
        <Icon name="info" size={17} color={colors.primary} />
        <AppText variant="caption" color={colors.primaryTintText} style={styles.noteText}>
          Les transferts entre vos propres comptes ne comptent pas comme des dépenses.
        </AppText>
      </View>
      <Button label="Ajouter un compte" variant="secondary" onPress={() => setAdding(true)} />
      <NewAccountSheet visible={adding} onClose={() => setAdding(false)} />
    </Page>
  );
}

function NewAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { db, userId, newId, changed } = useData();
  const [preset, setPreset] = useState(0);
  const [name, setName] = useState(ACCOUNT_PRESETS[0]!.name);
  const [type, setType] = useState<AccountType>(ACCOUNT_PRESETS[0]!.type);
  const [provider, setProvider] = useState<string | null>(null);
  const [opening, setOpening] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = (i: number) => {
    const p = ACCOUNT_PRESETS[i]!;
    setPreset(i);
    setName(p.name);
    setType(p.type);
    setProvider(p.provider);
  };

  const save = async () => {
    if (!db || !userId) return;
    setBusy(true);
    setError(null);
    try {
      await createAccount(db, userId, { name, account_type: type, provider, opening_balance_minor: Number(opening || '0') }, newId);
      changed();
      setOpening('');
      onClose();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Impossible d’enregistrer ce compte.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <FormScroll style={styles.sheet} contentContainerStyle={{ padding: spacing.xxl, paddingBottom: insets.bottom + 24 }}>
          <View style={styles.sheetHeader}>
            <AppText variant="title" accessibilityRole="header">
              Nouveau compte
            </AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} hitSlop={10}>
              <Icon name="close" />
            </Pressable>
          </View>
          <View style={styles.chips}>
            {ACCOUNT_PRESETS.map((p, i) => (
              <Pressable
                key={p.name}
                accessibilityRole="radio"
                accessibilityState={{ selected: i === preset }}
                onPress={() => pick(i)}
                style={[styles.chip, i === preset && styles.chipOn]}>
                <AppText variant="label" color={i === preset ? colors.textOnPrimary : colors.textStrong}>
                  {p.name}
                </AppText>
              </Pressable>
            ))}
          </View>
          {error && <Banner tone="error" text={error} />}
          <TextField label="Nom du compte" icon="edit" value={name} onChangeText={setName} />
          <TextField
            label="Solde actuel (FCFA)"
            icon="payments"
            placeholder="0"
            keyboardType="number-pad"
            value={opening ? formatAmount(Number(opening)) : ''}
            onChangeText={(t) => setOpening(t.replace(/\D/g, '').slice(0, 12))}
          />
          <AppText variant="caption" color={colors.textSecondary} style={styles.help}>
            Le solde actuel devient le solde initial du compte. Il ne pourra plus changer une fois le premier mouvement saisi.
          </AppText>
          <Button label={busy ? 'Enregistrement…' : 'Ajouter le compte'} loading={busy} onPress={save} />
        </FormScroll>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  total: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.8, color: colors.text, marginTop: 4 },
  list: { paddingVertical: 4 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.primaryTint, borderRadius: radius.md, padding: 12 },
  noteText: { flex: 1, lineHeight: 18 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,21,19,0.45)' },
  // Hauteur fixe : il reste ainsi de la place au-dessus du clavier.
  sheet: { height: '90%', flexGrow: 0, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.lg },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, paddingVertical: 9 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  help: { marginTop: -6, marginBottom: spacing.lg, lineHeight: 18 },
});
