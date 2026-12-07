import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { AppNotification } from '@/data/notify';
import type { RecurringRow } from '@/data/recurring';
import { formatMoney } from '@/lib/format';

/** Notifications Android locales (expo-notifications), sans service de push. */

const CHANNEL = 'alertes';
const RECURRING_PREFIX = 'rec:';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Alertes RELIO',
    description: 'Budgets, échéances, objectifs et tendances',
    importance: AndroidImportance.DEFAULT,
    lightColor: '#4D5B7A',
  });
}

export async function permissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestPermission(): Promise<boolean> {
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

export async function present(list: AppNotification[]) {
  if (list.length === 0 || (await permissionStatus()) !== 'granted') return;
  await ensureChannel();
  for (const n of list) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: { href: n.href ?? '/notifications' } },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    });
  }
}

/**
 * Rappels des échéances, programmés sur le téléphone à 9 h le jour J : ils arrivent même si
 * l'appli reste fermée. Reprogrammés à chaque mise à jour des données.
 */
export async function scheduleRecurringReminders(rows: RecurringRow[], enabled: boolean, now: Date = new Date()) {
  if ((await permissionStatus()) !== 'granted') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((s) => s.identifier.startsWith(RECURRING_PREFIX)).map((s) => Notifications.cancelScheduledNotificationAsync(s.identifier)),
  );
  if (!enabled) return;
  await ensureChannel();
  for (const r of rows) {
    if (!r.is_active) continue;
    const due = new Date(r.next_due_at);
    const at = new Date(due.getFullYear(), due.getMonth(), due.getDate(), 9, 0);
    if (at <= now) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${RECURRING_PREFIX}${r.id}`,
      content: {
        title: `${r.title} : échéance aujourd’hui`,
        body: `${formatMoney(r.amount_minor)} ${r.kind === 'expense' ? 'à payer' : 'à recevoir'}. Ouvrez RELIO pour l’enregistrer.`,
        data: { href: '/home' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}

export function onNotificationTap(handler: (href: string) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const href = r.notification.request.content.data?.href;
    if (typeof href === 'string') handler(href);
  });
  return () => sub.remove();
}
