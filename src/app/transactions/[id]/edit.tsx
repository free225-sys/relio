import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { TransactionForm } from '@/components/TransactionForm';
import { useQuery } from '@/data/DataProvider';
import { getTransaction } from '@/data/repo';
import { colors } from '@/theme/tokens';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: tx } = useQuery((d) => getTransaction(d, id), [id]);
  if (!tx) return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  return <TransactionForm kind={tx.kind} existing={tx} />;
}
