import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { Icon, type IconName } from '@/components/Icon';
import { useData, useQuery } from '@/data/DataProvider';
import { unreadCount } from '@/data/notify';
import { pendingCount } from '@/data/repo';
import { supportAvailable } from '@/support/store';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

type Item = { icon: IconName; label: string; href: Href; badge?: number };

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { fullName, email, signOut } = useAuth();
  const { db, sync, syncNow } = useData();
  const { data: unread } = useQuery((d) => unreadCount(d));
  const [leaving, setLeaving] = useState(false);

  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'Mon argent',
      items: [
        { icon: 'account-balance-wallet', label: 'Mes comptes et moyens de paiement', href: '/accounts' },
        { icon: 'savings', label: 'Objectifs d’épargne', href: '/goals' },
        { icon: 'event-repeat', label: 'Paiements récurrents', href: '/recurring' },
        { icon: 'category', label: 'Catégories', href: '/settings/categories' },
        { icon: 'insights', label: 'Analyse', href: '/analytics' },
      ],
    },
    {
      title: 'Réglages',
      items: [
        { icon: 'notifications-none', label: 'Notifications', href: '/notifications', badge: unread ?? 0 },
        { icon: 'lock-outline', label: 'Sécurité', href: '/settings/security' },
        { icon: 'palette', label: 'Apparence', href: '/settings/appearance' },
        { icon: 'file-download', label: 'Export des données', href: '/settings/export' },
      ],
    },
    {
      title: 'Aide et informations',
      items: [
        { icon: 'help-outline', label: 'Aide et support', href: '/settings/help' },
        ...(supportAvailable ? [{ icon: 'favorite-border' as const, label: 'Soutenir RELIO', href: '/settings/support' as const }] : []),
        { icon: 'privacy-tip', label: 'Confidentialité et suppression du compte', href: '/settings/privacy' },
        { icon: 'gavel', label: 'Conditions d’utilisation', href: '/legal' },
      ],
    },
  ];

  const initials = (fullName ?? email ?? '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

  const doSignOut = async () => {
    setLeaving(true);
    await signOut(); // la règle d'accès ramène à la connexion
  };

  // Les modifications pas encore envoyées seraient perdues : on tente d'abord un envoi.
  const confirmSignOut = async () => {
    if (sync.pending + sync.blocked > 0) await syncNow();
    const counts = db ? await pendingCount(db) : { pending: 0, blocked: 0 };
    const waiting = counts.pending + counts.blocked;
    Alert.alert(
      'Se déconnecter ?',
      waiting > 0
        ? `${waiting} modification${waiting > 1 ? 's' : ''} n’${waiting > 1 ? 'ont' : 'a'} pas encore été envoyée${waiting > 1 ? 's' : ''} et ser${waiting > 1 ? 'ont' : 'a'} perdue${waiting > 1 ? 's' : ''}. Reconnectez-vous à Internet avant de vous déconnecter.`
        : 'Vos données restent sauvegardées sur votre compte. Elles seront effacées de ce téléphone.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: waiting > 0 ? 'Se déconnecter quand même' : 'Se déconnecter', style: 'destructive', onPress: doSignOut },
      ],
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md, paddingBottom: 32 }]}>
      <AppText variant="title" accessibilityRole="header">
        Profil
      </AppText>

      <Pressable accessibilityRole="button" accessibilityHint="Modifier vos informations" onPress={() => router.push('/settings/profile')} style={styles.user}>
        <View style={styles.avatar}>
          <AppText style={styles.initials}>{initials}</AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="heading" numberOfLines={1}>
            {fullName ?? 'Mon profil'}
          </AppText>
          <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
            {email}
          </AppText>
        </View>
        <Icon name="chevron-right" color={colors.textTertiary} />
      </Pressable>

      {groups.map((g) => (
        <View key={g.title} style={styles.group}>
          <AppText variant="label" color={colors.textSecondary} style={styles.groupTitle}>
            {g.title}
          </AppText>
          <View style={styles.card}>
            {g.items.map((it, i) => (
              <Pressable
                key={it.label}
                accessibilityRole="button"
                accessibilityLabel={it.badge ? `${it.label}, ${it.badge} non lue${it.badge > 1 ? 's' : ''}` : it.label}
                onPress={() => router.push(it.href)}
                style={({ pressed }) => [styles.row, i < g.items.length - 1 && styles.divider, pressed && { opacity: 0.6 }]}>
                <Icon name={it.icon} color={colors.textStrong} />
                <AppText variant="bodyStrong" style={styles.flex}>
                  {it.label}
                </AppText>
                {it.badge ? (
                  <View style={styles.badge}>
                    <AppText style={styles.badgeText}>{it.badge > 99 ? '99+' : it.badge}</AppText>
                  </View>
                ) : null}
                <Icon name="chevron-right" size={19} color={colors.textTertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}

      <View style={styles.about}>
        <BrandMark size={40} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">RELIO</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            Version {Constants.expoConfig?.version ?? '—'} · conçu par Relais IT, Abidjan
          </AppText>
        </View>
      </View>

      <Pressable accessibilityRole="button" disabled={leaving} onPress={confirmSignOut} style={({ pressed }) => [styles.logout, pressed && { opacity: 0.7 }]}>
        <Icon name="logout" color={colors.danger} />
        <AppText variant="bodyStrong" color={colors.danger}>
          {leaving ? 'Déconnexion…' : 'Se déconnecter'}
        </AppText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, gap: 14 },
  user: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 17 },
  avatar: { width: 54, height: 54, borderRadius: 19, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: fonts.bold, fontSize: 19, color: '#FFFFFF' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  group: { gap: 7 },
  groupTitle: { paddingHorizontal: 3 },
  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 54 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { fontFamily: fonts.bold, fontSize: 11.5, color: '#FFFFFF' },
  about: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 15 },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(179,64,47,0.2)', backgroundColor: colors.surface },
});
