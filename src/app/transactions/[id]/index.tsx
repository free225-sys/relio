import { router, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { useData, useQuery } from '@/data/DataProvider';
import { deleteTransaction, duplicateTransaction, getTransaction } from '@/data/repo';
import { dayLabel, timeLabel } from '@/lib/dates';
import { formatAmount, formatSigned } from '@/lib/format';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts } from '@/theme/tokens';

const KIND_LABEL = { expense: 'Dépense', income: 'Revenu', transfer: 'Transfert' } as const;

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, newId, changed } = useData();
  const { data: t } = useQuery((d) => getTransaction(d, id), [id]);

  if (!t || t.deleted_at) return <Page title="Détail">{null}</Page>;
  const s = categoryStyle(t.category_icon, t.kind);
  const signed = t.kind === 'income' ? t.amount_minor : t.kind === 'expense' ? -t.amount_minor : 0;

  const remove = () =>
    Alert.alert('Supprimer cette transaction ?', 'Elle disparaîtra de la liste et des soldes.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (!db) return;
          await deleteTransaction(db, t.id, newId);
          changed();
          router.back();
        },
      },
    ]);

  const duplicate = async () => {
    if (!db) return;
    const copy = await duplicateTransaction(db, t.id, newId);
    changed();
    router.replace({ pathname: '/transactions/[id]', params: { id: copy.id } });
  };

  const rows: [string, string][] = [
    ['Type', KIND_LABEL[t.kind]],
    ...(t.kind !== 'transfer' ? ([['Catégorie', t.category_name ?? '—']] as [string, string][]) : []),
    ...(t.source_name ? ([[t.kind === 'transfer' ? 'Depuis' : 'Payé avec', t.source_name]] as [string, string][]) : []),
    ...(t.destination_name ? ([[t.kind === 'transfer' ? 'Vers' : 'Reçu sur', t.destination_name]] as [string, string][]) : []),
    ['Date', `${dayLabel(t.occurred_at)} · ${timeLabel(t.occurred_at)}`],
    ...(t.note ? ([['Note', t.note]] as [string, string][]) : []),
  ];

  return (
    <Page title="Détail">
      <Card style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: s.tint }]}>
          <Icon name={s.icon} size={27} color={s.color} />
        </View>
        <AppText variant="heading" style={styles.center}>
          {t.merchant || t.title || t.category_name || 'Transfert'}
        </AppText>
        <AppText style={[styles.amount, { color: t.kind === 'income' ? colors.positive : colors.text }]}>
          {t.kind === 'transfer' ? formatAmount(t.amount_minor) : formatSigned(signed)} FCFA
        </AppText>
      </Card>
      <Card style={styles.list}>
        {rows.map(([k, v], i) => (
          <View key={k} style={[styles.row, i < rows.length - 1 && styles.divider]}>
            <AppText variant="label" color={colors.textSecondary}>
              {k}
            </AppText>
            <AppText variant="bodyStrong" style={styles.value}>
              {v}
            </AppText>
          </View>
        ))}
      </Card>
      <View style={styles.actions}>
        <Button
          label="Modifier"
          variant="secondary"
          style={styles.half}
          onPress={() => router.push({ pathname: '/transactions/[id]/edit', params: { id: t.id } })}
        />
        <Button label="Dupliquer" variant="secondary" style={styles.half} onPress={duplicate} />
      </View>
      {t.kind !== 'transfer' && (
        <Button
          label="Rendre récurrent"
          variant="ghost"
          onPress={() => router.push({ pathname: '/recurring/new', params: { from: t.id } })}
        />
      )}
      <Button label="Supprimer la transaction" variant="danger" onPress={remove} />
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  icon: { width: 56, height: 56, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  amount: { fontFamily: fonts.bold, fontSize: 30, letterSpacing: -1 },
  list: { paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, minHeight: 48, paddingVertical: 8 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  value: { flexShrink: 1, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
