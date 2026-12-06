import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { Icon } from '@/components/Icon';
import { SupabaseStatus } from '@/components/SupabaseStatus';
import { GROUP_LABELS, STATUS_LABELS, getRoute, type RouteLink } from '@/navigation/routes';
import { colors, minTouch, radius, spacing } from '@/theme/tokens';

/**
 * Écran provisoire du lot 0 : il affiche ce que la route devra faire, le lot
 * qui la développe, et les liens vers les écrans qu'elle ouvre.
 * Chaque lot remplace les écrans provisoires de son périmètre.
 */
export function RoutePlaceholder({ id }: { id: string }) {
  const route = getRoute(id);
  const insets = useSafeAreaInsets();
  const isSheet = route.group === 'feuilles' || route.id === 'add';
  const isTab = route.group === 'onglets' && !isSheet;
  const canGoBack = !isTab && router.canGoBack();
  const { signOut } = useAuth();

  const open = async (link: RouteLink) => {
    if (link.action === 'logout') {
      await signOut(); // la règle d'accès ramène à la connexion
      return;
    }
    const href = link.href as Href;
    if (link.replace) router.replace(href);
    else router.push(href);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: (isSheet ? spacing.xl : insets.top + spacing.md), paddingBottom: insets.bottom + spacing.xxl },
      ]}>
      <View style={styles.header}>
        {canGoBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isSheet ? 'Fermer' : 'Retour'}
            onPress={() => router.back()}
            style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: colors.chip }]}>
            <Icon name={isSheet ? 'close' : 'arrow-back'} />
          </Pressable>
        ) : route.group === 'acces' ? (
          <BrandMark size={36} />
        ) : null}
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {route.title}
        </AppText>
      </View>

      <View style={styles.card}>
        <View style={styles.badges}>
          <Badge label={`Lot ${route.lot}`} strong />
          <Badge label={GROUP_LABELS[route.group]} />
          <Badge label={STATUS_LABELS[route.prototype]} />
        </View>
        <AppText style={styles.summary}>{route.summary}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          Route {route.path}
        </AppText>
      </View>

      {route.id === 'splash' && <SupabaseStatus />}

      {route.links.length > 0 && (
        <View style={styles.card}>
          <AppText variant="label" color={colors.textSecondary} style={styles.linksTitle}>
            Ouvre
          </AppText>
          {route.links.map((link, index) => (
            <Pressable
              key={`${link.href}-${link.label}`}
              accessibilityRole="link"
              onPress={() => open(link)}
              style={({ pressed }) => [
                styles.linkRow,
                index < route.links.length - 1 && styles.linkDivider,
                pressed && { opacity: 0.6 },
              ]}>
              <AppText variant="bodyStrong" style={styles.linkLabel}>
                {link.label}
              </AppText>
              <Icon name="chevron-right" color={colors.textTertiary} />
            </Pressable>
          ))}
        </View>
      )}

      <AppText variant="caption" color={colors.textSecondary} style={styles.footer}>
        Écran provisoire du lot 0. Il sera remplacé pendant le lot {route.lot}.
      </AppText>
    </ScrollView>
  );
}

function Badge({ label, strong = false }: { label: string; strong?: boolean }) {
  return (
    <View style={[styles.badge, strong && { backgroundColor: colors.primary }]}>
      <AppText variant="caption" color={strong ? colors.textOnPrimary : colors.textStrong}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  title: { flexShrink: 1 },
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { backgroundColor: colors.chip, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  summary: { lineHeight: 21 },
  linksTitle: { marginBottom: 2 },
  linkRow: { minHeight: minTouch + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  linkDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  linkLabel: { flex: 1 },
  footer: { textAlign: 'center', marginTop: spacing.sm },
});
