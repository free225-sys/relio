import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useData } from '@/data/DataProvider';
import { confirmDue, skipDue, type RecurringRow } from '@/data/recurring';
import { dayLabel } from '@/lib/dates';
import { formatSigned } from '@/lib/format';
import { categoryStyle } from '@/theme/categories';
import { colors, fonts } from '@/theme/tokens';

/** Échéances à confirmer : « Enregistrer » crée la transaction, « Passer » avance l'échéance. */
export function DueList({ items }: { items: RecurringRow[] }) {
  const { db, newId, changed } = useData();
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (id: string, fn: typeof confirmDue | typeof skipDue) => {
    if (!db) return;
    setBusy(id);
    try {
      await fn(db, id, newId);
      changed();
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.head}>
        <Icon name="event-repeat" size={19} color={colors.warningText} />
        <AppText variant="heading" style={styles.flex}>
          {items.length > 1 ? `${items.length} paiements à confirmer` : 'Paiement à confirmer'}
        </AppText>
      </View>
      {items.map((r) => {
        const s = categoryStyle(r.category_icon, r.kind);
        return (
          <View key={r.id} style={styles.item}>
            <View style={styles.line}>
              <View style={[styles.icon, { backgroundColor: s.tint }]}>
                <Icon name={s.icon} size={18} color={s.color} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {r.title}
                </AppText>
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  Échéance {dayLabel(r.next_due_at).toLowerCase()} · {r.account_name}
                </AppText>
              </View>
              <AppText style={[styles.amount, r.kind === 'income' && { color: colors.positive }]}>
                {formatSigned(r.kind === 'income' ? r.amount_minor : -r.amount_minor)}
              </AppText>
            </View>
            <View style={styles.actions}>
              <Button label="Passer" variant="secondary" style={styles.flex} disabled={busy === r.id} onPress={() => act(r.id, skipDue)} />
              <Button label="Enregistrer" style={styles.flex} loading={busy === r.id} onPress={() => act(r.id, confirmDue)} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.warningTint, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(180,116,28,0.2)', padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  item: { backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  amount: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  actions: { flexDirection: 'row', gap: 8 },
});
