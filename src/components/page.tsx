import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { FormScroll } from '@/components/FormScroll';
import { Icon, type IconName } from '@/components/Icon';
import { useData } from '@/data/DataProvider';
import { colors, minTouch, radius, spacing } from '@/theme/tokens';

/** Page empilée : bouton retour, titre, contenu défilant. */
export function Page({ title, children, right, tab = false }: { title: string; children: ReactNode; right?: ReactNode; tab?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <FormScroll
      style={styles.page}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + 32 }]}>
      <View style={styles.header}>
        {!tab && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
            style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: colors.chip }]}>
            <Icon name="arrow-back" />
          </Pressable>
        )}
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {right}
      </View>
      {children}
    </FormScroll>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({
  icon,
  tint,
  color,
  title,
  subtitle,
  right,
  onPress,
  last = false,
}: {
  icon: IconName;
  tint: string;
  color: string;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const body = (
    <>
      <View style={[styles.rowIcon, { backgroundColor: tint }]}>
        <Icon name={icon} size={19} color={color} />
      </View>
      <View style={styles.rowText}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
    </>
  );
  const style = [styles.row, !last && styles.rowDivider];
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [...style, pressed && { opacity: 0.6 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

/** État de l'envoi vers Supabase : en attente, hors ligne, bloqué. */
export function SyncBadge() {
  const { sync } = useData();
  let text: string | null = null;
  let color: string = colors.textSecondary;
  let icon: IconName = 'cloud-done';
  if (sync.blocked > 0) {
    text = `${sync.blocked} modification${sync.blocked > 1 ? 's' : ''} refusée${sync.blocked > 1 ? 's' : ''} par le serveur`;
    color = colors.danger;
    icon = 'error';
  } else if (!sync.online && sync.pending > 0) {
    text = `Hors ligne : ${sync.pending} en attente d’envoi`;
    color = colors.info;
    icon = 'cloud-off';
  } else if (sync.pending > 0) {
    text = sync.syncing ? 'Envoi en cours…' : `${sync.pending} en attente d’envoi`;
    icon = 'cloud-upload';
  } else {
    text = sync.online ? 'Tout est enregistré' : 'Hors ligne';
    icon = sync.online ? 'cloud-done' : 'cloud-off';
    if (sync.online) color = colors.positive;
  }
  return (
    <View style={styles.sync} accessibilityLiveRegion="polite">
      <Icon name={icon} size={16} color={color} />
      <AppText variant="caption" color={color}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xs },
  title: { flex: 1 },
  iconButton: {
    width: minTouch,
    height: minTouch,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg + 2, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: 10 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  sync: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
});
