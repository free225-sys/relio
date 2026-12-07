import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useData } from '@/data/DataProvider';
import { useDataError } from '@/state/errors';
import { colors, radius, spacing } from '@/theme/tokens';

/** Bandeau commun quand une lecture de la base locale échoue. */
export function DataErrorBanner() {
  const error = useDataError();
  const { changed } = useData();
  const insets = useSafeAreaInsets();
  if (!error) return null;
  return (
    <View style={[styles.banner, { top: insets.top + 6 }]} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Icon name="error-outline" color={colors.danger} />
      <AppText variant="label" color={colors.text} style={styles.flex}>
        Certaines données n’ont pas pu être affichées.
      </AppText>
      <Pressable accessibilityRole="button" onPress={changed} hitSlop={10} style={styles.retry}>
        <AppText variant="label" color={colors.primary}>
          Réessayer
        </AppText>
      </Pressable>
    </View>
  );
}

/** Écran de secours si un écran plante : l'appli ne se ferme pas, on peut réessayer. */
export function CrashScreen({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.crash} contentContainerStyle={[styles.crashContent, { paddingTop: insets.top + 48 }]}>
      <View style={styles.crashIcon}>
        <Icon name="build-circle" size={34} color={colors.primary} />
      </View>
      <AppText variant="title" style={styles.center}>
        Un problème est survenu
      </AppText>
      <AppText variant="body" color={colors.textSecondary} style={styles.center}>
        Vos données sont en sécurité sur le téléphone. Réessayez ; si le problème revient, écrivez à contact@relaisit.com en indiquant ce que vous faisiez.
      </AppText>
      <Button label="Réessayer" onPress={retry} style={styles.stretch} />
      <AppText variant="caption" color={colors.textTertiary} style={styles.center} selectable>
        {error.message.slice(0, 200)}
      </AppText>
    </ScrollView>
  );
}

/** Bloc gris d'attente pendant la première lecture. */
export function Skeleton({ height = 72, style }: { height?: number; style?: object }) {
  return <View style={[styles.skeleton, { height }, style]} accessibilityLabel="Chargement" accessibilityRole="progressbar" />;
}

export function SkeletonList({ count = 3, height = 72 }: { count?: number; height?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.dangerTint,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(179,64,47,0.25)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    elevation: 4,
  },
  flex: { flex: 1 },
  retry: { minHeight: 32, justifyContent: 'center' },
  crash: { flex: 1, backgroundColor: colors.background },
  crashContent: { padding: spacing.xl, gap: 14, alignItems: 'center' },
  crashIcon: { width: 68, height: 68, borderRadius: 24, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch', marginTop: 8 },
  skeleton: { backgroundColor: colors.track, borderRadius: radius.lg, opacity: 0.7 },
  list: { gap: 10 },
});
