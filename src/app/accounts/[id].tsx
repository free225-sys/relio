import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner } from '@/components/form';
import { Card, Page, Row } from '@/components/page';
import { useData, useQuery } from '@/data/DataProvider';
import { DomainError, deleteAccount, listAccounts, listTransactions, updateAccount } from '@/data/repo';
import { formatMoney, formatSigned } from '@/lib/format';
import { ACCOUNT_TYPE_LABELS, accountStyle } from '@/theme/accounts';
import { colors, fonts } from '@/theme/tokens';

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, newId, changed } = useData();
  const { data: account } = useQuery(async (d) => (await listAccounts(d, { includeArchived: true })).find((a) => a.id === id) ?? null, [id]);
  const { data: history } = useQuery((d) => listTransactions(d, { accountId: id, limit: 50 }), [id]);
  const [error, setError] = useState<string | null>(null);

  if (!account) return <Page title="Compte">{null}</Page>;
  const s = accountStyle(account.account_type, account.provider);

  const archive = async () => {
    if (!db) return;
    try {
      await updateAccount(db, account.id, { is_archived: account.is_archived ? 0 : 1 }, newId);
      changed();
      if (!account.is_archived) router.back();
    } catch (e) {
      setError(e instanceof DomainError ? e.message : 'Action impossible.');
    }
  };

  const remove = () =>
    Alert.alert('Supprimer ce compte ?', 'Il disparaîtra de la liste. Cette action ne supprime aucun mouvement.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (!db) return;
          try {
            await deleteAccount(db, account.id, newId);
            changed();
            router.back();
          } catch (e) {
            setError(e instanceof DomainError ? e.message : 'Suppression impossible.');
          }
        },
      },
    ]);

  return (
    <Page title={account.name}>
      <Card>
        <AppText variant="caption" color={colors.textSecondary}>
          {ACCOUNT_TYPE_LABELS[account.account_type]}
          {account.is_archived ? ' · archivé' : ''}
        </AppText>
        <AppText style={styles.balance}>{formatMoney(account.balance_minor)}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          Solde initial : {formatMoney(account.opening_balance_minor)}
        </AppText>
      </Card>
      {error && <Banner tone="error" text={error} />}
      <AppText variant="label" color={colors.textSecondary}>
        Derniers mouvements
      </AppText>
      <Card style={styles.list}>
        {history && history.length === 0 && (
          <AppText color={colors.textSecondary} style={styles.empty}>
            Aucun mouvement pour l’instant.
          </AppText>
        )}
        {history?.map((t, i) => {
          const incoming = t.destination_account_id === account.id;
          const label =
            t.kind === 'transfer' ? (incoming ? `Depuis ${t.source_name ?? 'un compte'}` : `Vers ${t.destination_name ?? 'un compte'}`) : (t.category_name ?? '');
          return (
            <Row
              key={t.id}
              icon={t.kind === 'transfer' ? 'swap-horiz' : incoming ? 'south-west' : 'north-east'}
              tint={`${s.color}15`}
              color={s.color}
              title={t.title || t.merchant || t.category_name || 'Transfert'}
              subtitle={`${label} · ${new Date(t.occurred_at).toLocaleDateString('fr-FR')}`}
              last={i === history.length - 1}
              onPress={() => router.push({ pathname: '/transactions/[id]', params: { id: t.id } })}
              right={
                <AppText variant="bodyStrong" color={incoming ? colors.positive : colors.text}>
                  {formatSigned(incoming ? t.amount_minor : -t.amount_minor)}
                </AppText>
              }
            />
          );
        })}
      </Card>
      <View style={styles.actions}>
        <Button label={account.is_archived ? 'Réactiver le compte' : 'Archiver le compte'} variant="secondary" onPress={archive} />
        <Button label="Supprimer le compte" variant="danger" onPress={remove} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  balance: { fontFamily: fonts.bold, fontSize: 30, letterSpacing: -0.9, color: colors.text, marginVertical: 4 },
  list: { paddingVertical: 4 },
  empty: { paddingVertical: 16, textAlign: 'center' },
  actions: { gap: 10, marginTop: 8 },
});
