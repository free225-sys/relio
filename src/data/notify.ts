import { budgetOverview } from '@/data/budgets';
import { nowIso, type Db } from '@/data/db';
import { listGoals } from '@/data/goals';
import { dueRecurring } from '@/data/recurring';
import type { NewId } from '@/data/repo';
import { formatMoney } from '@/lib/format';

/**
 * Notifications calculées sur le téléphone (décision du 2026-12-07) : aucune donnée ne part
 * vers un service de push. Chaque alerte a une clé stable ; elle n'est créée qu'une fois.
 */

export type NotificationType = 'budget' | 'recurring' | 'goal' | 'trend';

export const NOTIFICATION_TYPES: { key: NotificationType; label: string; hint: string }[] = [
  { key: 'budget', label: 'Budgets', hint: 'Seuil d’alerte atteint ou budget dépassé' },
  { key: 'recurring', label: 'Paiements récurrents', hint: 'Échéance du jour à confirmer' },
  { key: 'goal', label: 'Objectifs', hint: 'Moitié du chemin et objectif atteint' },
  { key: 'trend', label: 'Tendances', hint: 'Semaine nettement plus chargée que la précédente' },
];

/** Au plus 3 notifications Android par jour, entre 8 h et 21 h ; les autres restent dans l'appli. */
export const MAX_PUSH_PER_DAY = 3;
export const QUIET_START_HOUR = 21;
export const QUIET_END_HOUR = 8;

export type AppNotification = {
  id: string;
  key: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string | null;
  created_at: string;
  read_at: string | null;
  pushed_at: string | null;
};

type Candidate = Pick<AppNotification, 'key' | 'type' | 'title' | 'body' | 'href'>;

const PREF = (t: NotificationType) => `pref_notify_${t}`;

export async function getNotificationPrefs(db: Db): Promise<Record<NotificationType, boolean>> {
  const rows = await db.all<{ key: string; value: string }>("select key, value from meta where key like 'pref_notify_%'");
  const out = { budget: true, recurring: true, goal: true, trend: true };
  for (const r of rows) {
    const t = r.key.replace('pref_notify_', '') as NotificationType;
    if (t in out) out[t] = r.value !== '0';
  }
  return out;
}

export async function setNotificationPref(db: Db, type: NotificationType, on: boolean): Promise<void> {
  await db.run('insert or replace into meta(key, value) values (?, ?)', [PREF(type), on ? '1' : '0']);
}

function startOfWeek(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); // lundi
  return s;
}

async function expenseBetween(db: Db, from: Date, to: Date): Promise<number> {
  const row = await db.first<{ s: number | null }>(
    "select sum(amount_minor) as s from transactions where deleted_at is null and kind = 'expense' and occurred_at >= ? and occurred_at < ?",
    [from.toISOString(), to.toISOString()],
  );
  return row?.s ?? 0;
}

/** Toutes les alertes valables maintenant (avant filtrage par les réglages et dédoublonnage). */
export async function candidates(db: Db, now: Date = new Date()): Promise<Candidate[]> {
  const out: Candidate[] = [];
  const [y, m] = [now.getFullYear(), now.getMonth()];
  const month = `${y}-${String(m + 1).padStart(2, '0')}`;

  const o = await budgetOverview(db, y, m);
  for (const l of o.lines) {
    if (l.status === 'ok') continue;
    out.push({
      key: `budget:${l.category_id}:${month}:${l.status}`,
      type: 'budget',
      title: l.status === 'depasse' ? `Budget ${l.name} dépassé` : `Budget ${l.name} à ${l.pct} %`,
      body:
        l.status === 'depasse'
          ? `${formatMoney(l.spent)} dépensés pour une limite de ${formatMoney(l.limit)}.`
          : `Il reste ${formatMoney(Math.max(0, l.limit - l.spent))} pour ce mois.`,
      href: '/budgets',
    });
  }
  if (o.global?.explicit && o.global.status !== 'ok') {
    out.push({
      key: `budget:global:${month}:${o.global.status}`,
      type: 'budget',
      title: o.global.status === 'depasse' ? 'Budget du mois dépassé' : `Budget du mois à ${o.global.pct} %`,
      body: `${formatMoney(o.global.spent)} dépensés sur ${formatMoney(o.global.limit)}.`,
      href: '/budgets',
    });
  }

  for (const r of await dueRecurring(db, now)) {
    out.push({
      key: `recurring:${r.id}:${r.next_due_at}`,
      type: 'recurring',
      title: `${r.title} : échéance à confirmer`,
      body: `${formatMoney(r.amount_minor)} ${r.kind === 'expense' ? 'à payer' : 'à recevoir'}. Touchez pour l’enregistrer.`,
      href: '/home',
    });
  }

  for (const g of await listGoals(db, now)) {
    if (g.saved >= g.target_minor) {
      out.push({ key: `goal:${g.id}:reached`, type: 'goal', title: `Objectif « ${g.name} » atteint`, body: `Bravo, ${formatMoney(g.saved)} mis de côté.`, href: `/goals/${g.id}` });
    } else if (g.pct >= 50) {
      out.push({
        key: `goal:${g.id}:50`,
        type: 'goal',
        title: `« ${g.name} » : la moitié du chemin`,
        body: `${formatMoney(g.saved)} sur ${formatMoney(g.target_minor)}. Continuez ainsi.`,
        href: `/goals/${g.id}`,
      });
    }
  }

  // Semaine en cours comparée à la précédente, au même jour (à partir du mercredi).
  const week = startOfWeek(now);
  const dayIndex = (now.getDay() + 6) % 7;
  if (dayIndex >= 2) {
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const cur = await expenseBetween(db, week, tomorrow);
    const prevStart = new Date(week.getFullYear(), week.getMonth(), week.getDate() - 7);
    const prev = await expenseBetween(db, prevStart, new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate() - 7));
    if (prev > 0 && cur >= prev * 1.2 && cur - prev >= 5000) {
      out.push({
        key: `trend:${week.toISOString().slice(0, 10)}`,
        type: 'trend',
        title: 'Semaine plus chargée',
        body: `${formatMoney(cur)} dépensés depuis lundi, ${Math.round(((cur - prev) / prev) * 100)} % de plus que la semaine dernière à la même date.`,
        href: '/analytics',
      });
    }
  }
  return out;
}

/** Enregistre les nouvelles alertes et renvoie celles qui viennent d'être créées. */
export async function refreshNotifications(db: Db, newId: NewId, now: Date = new Date()): Promise<AppNotification[]> {
  const prefs = await getNotificationPrefs(db);
  const list = (await candidates(db, now)).filter((c) => prefs[c.type]);
  const created: AppNotification[] = [];
  for (const c of list) {
    const exists = await db.first<{ n: number }>('select count(*) as n from local_notifications where key = ?', [c.key]);
    if (exists?.n) continue;
    const n: AppNotification = { id: newId(), ...c, created_at: now.toISOString(), read_at: null, pushed_at: null };
    await db.run(
      'insert or ignore into local_notifications (id, key, type, title, body, href, created_at, read_at, pushed_at) values (?, ?, ?, ?, ?, ?, ?, null, null)',
      [n.id, n.key, n.type, n.title, n.body, n.href, n.created_at],
    );
    created.push(n);
  }
  return created;
}

/** Parmi les nouvelles alertes, celles à afficher en notification Android (plafond et heures calmes). */
export async function pickForPush(db: Db, fresh: AppNotification[], now: Date = new Date()): Promise<AppNotification[]> {
  const h = now.getHours();
  if (h >= QUIET_START_HOUR || h < QUIET_END_HOUR) return [];
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const sent = await db.first<{ n: number }>('select count(*) as n from local_notifications where pushed_at >= ?', [startOfDay]);
  const picked = fresh.slice(0, Math.max(0, MAX_PUSH_PER_DAY - (sent?.n ?? 0)));
  for (const n of picked) await db.run('update local_notifications set pushed_at = ? where id = ?', [now.toISOString(), n.id]);
  return picked;
}

export async function listNotifications(db: Db): Promise<AppNotification[]> {
  return db.all<AppNotification>('select * from local_notifications order by created_at desc limit 100');
}

export async function unreadCount(db: Db): Promise<number> {
  return (await db.first<{ n: number }>('select count(*) as n from local_notifications where read_at is null'))?.n ?? 0;
}

export async function markRead(db: Db, id: string): Promise<void> {
  await db.run('update local_notifications set read_at = ? where id = ? and read_at is null', [nowIso(), id]);
}

export async function markAllRead(db: Db): Promise<void> {
  await db.run('update local_notifications set read_at = ? where read_at is null', [nowIso()]);
}
