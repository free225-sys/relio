import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useData } from '@/data/DataProvider';
import { getNotificationPrefs, pickForPush, refreshNotifications } from '@/data/notify';
import { listRecurring } from '@/data/recurring';
import { onNotificationTap, present, scheduleRecurringReminders } from '@/notifications/os';

/** Recalcule les alertes après chaque changement de données (1,5 s après le dernier). */
export function NotificationRunner() {
  const { db, newId, version } = useData();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => onNotificationTap((href) => router.push(href as never)), []);

  useEffect(() => {
    if (!db) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const fresh = await refreshNotifications(db, newId);
        await present(await pickForPush(db, fresh));
        const prefs = await getNotificationPrefs(db);
        await scheduleRecurringReminders(await listRecurring(db), prefs.recurring);
      } catch {
        // Les notifications ne doivent jamais bloquer l'appli.
      }
    }, 1500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [db, newId, version]);

  return null;
}
