import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { colors, radius, spacing } from '@/theme/tokens';

const ITEMS: { href: Href; icon: IconName; title: string; sub: string; color: string }[] = [
  { href: '/add/expense', icon: 'north-east', title: 'Ajouter une dépense', sub: 'Moins de 10 secondes', color: colors.danger },
  { href: '/add/income', icon: 'south-west', title: 'Ajouter un revenu', sub: 'Salaire, freelance, autre', color: colors.positive },
  { href: '/add/transfer', icon: 'swap-horiz', title: 'Transfert entre comptes', sub: 'Ne compte pas comme une dépense', color: colors.info },
];

/** Menu du bouton + de la barre d'onglets. */
export default function AddMenuScreen() {
  return (
    <View style={styles.sheet}>
      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        Ajouter
      </AppText>
      {ITEMS.map((it) => (
        <Pressable
          key={it.title}
          accessibilityRole="button"
          onPress={() => router.replace(it.href)}
          style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.chip }]}>
          <View style={[styles.icon, { backgroundColor: `${it.color}15` }]}>
            <Icon name={it.icon} size={22} color={it.color} />
          </View>
          <View style={styles.text}>
            <AppText variant="bodyStrong">{it.title}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {it.sub}
            </AppText>
          </View>
          <Icon name="chevron-right" color={colors.textTertiary} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface, padding: spacing.xl, gap: 6 },
  title: { marginBottom: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 12, borderRadius: radius.lg, minHeight: 64 },
  icon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
