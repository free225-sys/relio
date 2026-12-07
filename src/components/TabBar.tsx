import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { colors, fonts, minTouch } from '@/theme/tokens';

const TABS: Record<string, { label: string; icon: IconName }> = {
  home: { label: 'Accueil', icon: 'cottage' },
  transactions: { label: 'Transactions', icon: 'receipt-long' },
  budgets: { label: 'Budgets', icon: 'donut-small' },
  profile: { label: 'Profil', icon: 'person' },
};

/**
 * Barre d'onglets du prototype : deux onglets, le bouton + au centre, deux onglets.
 * Le bouton + ouvre la feuille « Ajouter » au lieu d'un onglet.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => r.name in TABS);
  const half = Math.ceil(routes.length / 2);

  const renderTab = (route: (typeof state.routes)[number]) => {
    const tab = TABS[route.name];
    if (!tab) return null;
    const focused = state.routes[state.index]?.key === route.key;
    const color = focused ? colors.primary : colors.textTertiary;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={tab.label}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={styles.tab}>
        <Icon name={tab.icon} size={22} color={color} />
        <AppText style={[styles.tabLabel, { color }]}>{tab.label}</AppText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {routes.slice(0, half).map(renderTab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajouter une dépense, un revenu ou un transfert"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.add, pressed && { backgroundColor: colors.primaryPressed }]}>
        <Icon name="add" size={28} color={colors.textOnPrimary} />
      </Pressable>
      {routes.slice(half).map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tab: { flex: 1, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontFamily: fonts.bold, fontSize: 10.5 },
  add: {
    width: 54,
    height: 54,
    borderRadius: 19,
    marginHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: { shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 9, shadowOffset: { width: 0, height: 8 } },
      android: { elevation: 6 },
      default: { boxShadow: '0 8px 18px -8px rgba(77,91,122,0.9)' },
    }),
  },
});
