import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Banner } from '@/components/form';
import { Card, Page } from '@/components/page';
import { useData, useQuery } from '@/data/DataProvider';
import { exportRows, toCsv } from '@/data/export';
import { monthLabel } from '@/lib/dates';
import { colors } from '@/theme/tokens';

type Range = 'month' | 'last' | 'year' | 'all';

function bounds(range: Range, now = new Date()): { from?: string; to?: string; label: string; slug: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (range === 'month') return { from: new Date(y, m, 1).toISOString(), to: new Date(y, m + 1, 1).toISOString(), label: monthLabel(y, m), slug: `${y}-${String(m + 1).padStart(2, '0')}` };
  if (range === 'last') {
    const d = new Date(y, m - 1, 1);
    return { from: d.toISOString(), to: new Date(y, m, 1).toISOString(), label: monthLabel(d.getFullYear(), d.getMonth()), slug: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` };
  }
  if (range === 'year') return { from: new Date(y, 0, 1).toISOString(), to: new Date(y + 1, 0, 1).toISOString(), label: `Année ${y}`, slug: String(y) };
  return { label: 'Tout l’historique', slug: 'complet' };
}

const RANGES: { key: Range; label: string }[] = [
  { key: 'month', label: 'Ce mois-ci' },
  { key: 'last', label: 'Mois dernier' },
  { key: 'year', label: 'Cette année' },
  { key: 'all', label: 'Tout' },
];

export default function ExportScreen() {
  const [range, setRange] = useState<Range>('month');
  const b = bounds(range);
  const { data: rows } = useQuery((d) => exportRows(d, b.from, b.to), [range]);
  const { db } = useData();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (!db) return;
    setBusy(true);
    setError(null);
    try {
      const data = await exportRows(db, b.from, b.to);
      const file = new File(Paths.cache, `RELIO-transactions-${b.slug}.csv`);
      if (file.exists) file.delete();
      file.create();
      await file.write(toCsv(data));
      if (!(await Sharing.isAvailableAsync())) throw new Error('partage');
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Exporter les transactions', UTI: 'public.comma-separated-values-text' });
    } catch {
      setError('L’export n’a pas pu être partagé. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Export des données">
      <AppText variant="caption" color={colors.textSecondary}>
        Un fichier CSV qui s’ouvre dans Excel ou Google Sheets : date, type, montant, catégorie, comptes, libellé et note. Partagez-le par
        WhatsApp, e-mail ou enregistrez-le dans vos fichiers.
      </AppText>
      <View style={styles.chips}>
        {RANGES.map((r) => (
          <Chip key={r.key} label={r.label} on={range === r.key} onPress={() => setRange(r.key)} />
        ))}
      </View>
      <Card>
        <AppText variant="heading">{b.label}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {rows ? `${rows.length} transaction${rows.length > 1 ? 's' : ''}` : 'Calcul…'}
        </AppText>
      </Card>
      {error && <Banner tone="error" text={error} />}
      <Button label="Exporter en CSV" disabled={!rows || rows.length === 0} loading={busy} onPress={share} />
      <AppText variant="caption" color={colors.textSecondary}>
        Le fichier contient vos données financières : ne le partagez qu’avec des personnes de confiance.
      </AppText>
    </Page>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
