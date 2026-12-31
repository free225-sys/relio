import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SkeletonList } from '@/components/StatusLayers';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { useData, useQuery } from '@/data/DataProvider';
import {
  NOTIFICATION_TYPES,
  getNotificationPrefs,
  listNotifications,
  markAllRead,
  markRead,
  setNotificationPref,
  type AppNotification,
  type NotificationType,
} from '@/data/notify';
import { dayLabel, timeLabel } from '@/lib/dates';
import { permissionStatus, requestPermission } from '@/notifications/os';
import { Reveal } from '@/components/Reveal';
import { colors, fonts } from '@/theme/tokens';

const TYPE_ICON: Record<NotificationType, { icon: IconName; color: string }> = {
  budget: { icon: 'donut-small', color: colors.warningText },
  recurring: { icon: 'event-repeat', color: colors.info },
  goal: { icon: 'savings', color: colors.positive },
  trend: { icon: 'insights', color: '#8B4A6B' },
};

export default function NotificationsScreen() {
  const { db, changed } = useData();
  const { data: items } = useQuery((d) => listNotifications(d));
  const { data: prefs } = useQuery((d) => getNotificationPrefs(d));
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined' | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Statut de l'autorisation Android, relu au retour des réglages du téléphone.
  useEffect(() => {
    const read = () => permissionStatus().then(setPermission).catch(() => setPermission('denied'));
    read();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && read());
    return () => sub.remove();
  }, []);

  const open = async (n: AppNotification) => {
    if (!db) return;
    await markRead(db, n.id);
    changed();
    if (n.href) router.push(n.href as Href);
  };

  const readAll = async () => {
    if (!db) return;
    await markAllRead(db);
    changed();
  };

  const toggle = async (t: NotificationType, on: boolean) => {
    if (!db) return;
    await setNotificationPref(db, t, on);
    changed();
  };

  const allow = async () => {
    if (permission === 'denied') return Linking.openSettings();
    setPermission((await requestPermission()) ? 'granted' : await permissionStatus());
  };

  const unread = (items ?? []).filter((n) => !n.read_at).length;

  return (
    <Page
      title="Notifications"
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Réglages des notifications"
          accessibilityState={{ expanded: showSettings }}
          onPress={() => setShowSettings(!showSettings)}
          style={styles.iconBtn}>
          <Icon name="tune" size={19} />
        </Pressable>
      }>
      {permission && permission !== 'granted' && (
        <Card style={styles.permission}>
          <View style={styles.rowTop}>
            <Icon name="notifications-off" color={colors.warningText} />
            <AppText variant="caption" color={colors.textStrong} style={styles.flex}>
              {permission === 'denied'
                ? 'Les notifications de RELIO sont bloquées sur ce téléphone. Les alertes restent visibles ici.'
                : 'Autorisez les notifications pour être prévenu d’un budget dépassé ou d’une échéance, même appli fermée.'}
            </AppText>
          </View>
          <Button label={permission === 'denied' ? 'Ouvrir les réglages du téléphone' : 'Autoriser les notifications'} variant="secondary" onPress={allow} />
        </Card>
      )}

      {showSettings && prefs && (
        <Reveal>
          <Card style={styles.settings}>
            <AppText variant="heading">Me prévenir pour</AppText>
            {NOTIFICATION_TYPES.map((t, i) => (
              <View key={t.key} style={[styles.pref, i < NOTIFICATION_TYPES.length - 1 && styles.divider]}>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{t.label}</AppText>
                  <AppText variant="caption" color={colors.textSecondary}>
                    {t.hint}
                  </AppText>
                </View>
                <Switch
                  accessibilityLabel={t.label}
                  value={prefs[t.key]}
                  onValueChange={(on) => toggle(t.key, on)}
                  trackColor={{ true: colors.primary, false: colors.disabled }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
            <AppText variant="caption" color={colors.textSecondary}>
              Au plus 3 notifications par jour sur le téléphone, jamais entre 21 h et 8 h. Toutes les alertes restent dans cette liste.
            </AppText>
          </Card>
        </Reveal>
      )}

      {unread > 0 && (
        <Pressable accessibilityRole="button" onPress={readAll} hitSlop={8} style={styles.readAll}>
          <Icon name="done-all" size={18} color={colors.primary} />
          <AppText variant="label" color={colors.primary}>
            Tout marquer comme lu ({unread})
          </AppText>
        </Pressable>
      )}

      {!items && <SkeletonList count={4} height={76} />}
      {items && items.length === 0 && (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="notifications-none" size={30} color={colors.textTertiary} />
          </View>
          <AppText variant="heading">Rien de neuf</AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.center}>
            RELIO vous prévient quand un budget approche de sa limite, qu’une échéance arrive ou qu’un objectif avance.
          </AppText>
        </View>
      )}

      {items && items.length > 0 && (
        <Card style={styles.list}>
          {items.map((n, i) => {
            const s = TYPE_ICON[n.type];
            return (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityLabel={`${n.read_at ? '' : 'Non lue. '}${n.title}. ${n.body}`}
                onPress={() => open(n)}
                style={({ pressed }) => [styles.item, i < items.length - 1 && styles.divider, pressed && { opacity: 0.6 }]}>
                <View style={[styles.icon, { backgroundColor: `${s.color}15` }]}>
                  <Icon name={s.icon} size={19} color={s.color} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" style={!n.read_at && styles.unreadTitle}>
                    {n.title}
                  </AppText>
                  <AppText variant="caption" color={colors.textSecondary}>
                    {n.body}
                  </AppText>
                  <AppText variant="caption" color={colors.textTertiary}>
                    {dayLabel(n.created_at)} · {timeLabel(n.created_at)}
                  </AppText>
                </View>
                {!n.read_at && <View style={styles.dot} />}
              </Pressable>
            );
          })}
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  iconBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  permission: { gap: 12, backgroundColor: colors.warningTint, borderColor: 'rgba(180,116,28,0.2)' },
  rowTop: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  settings: { gap: 4 },
  pref: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  readAll: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', paddingVertical: 4 },
  list: { paddingVertical: 4 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12 },
  icon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  unreadTitle: { fontFamily: fonts.bold },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, marginTop: 6 },
  empty: { alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 22 },
  emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.track, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
});
