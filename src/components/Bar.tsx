import { View } from 'react-native';

import type { BudgetStatus } from '@/data/budgets';
import { colors } from '@/theme/tokens';

export const STATUS_LABEL: Record<BudgetStatus, string> = { ok: 'Dans les clous', attention: 'Attention', depasse: 'Dépassé' };

export function statusColor(status: BudgetStatus) {
  return status === 'depasse' ? colors.danger : status === 'attention' ? colors.warningText : colors.positive;
}

/** Barre de progression (plafonnée à 100 %). */
export function Bar({ pct, color, track = colors.track, height = 10 }: { pct: number; color: string; track?: string; height?: number }) {
  return (
    <View style={{ backgroundColor: track, height, borderRadius: 999, overflow: 'hidden' }}>
      <View style={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: '100%', borderRadius: 999, backgroundColor: color }} />
    </View>
  );
}
