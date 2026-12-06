/** Dates de l'appli : jours et mois en heure locale du téléphone, stockés en ISO UTC. */

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
}

/** Bornes [début, fin) d'un mois, en ISO, pour filtrer `occurred_at`. */
export function monthRange(year: number, month: number): { from: string; to: string } {
  return { from: new Date(year, month, 1).toISOString(), to: new Date(year, month + 1, 1).toISOString() };
}

export function monthLabel(year: number, month: number): string {
  const m = MONTHS[month] ?? '';
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${year}`;
}

/** « Aujourd'hui », « Hier » ou « 9 décembre ». */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const d = startOfDay(new Date(iso));
  const today = startOfDay(now);
  const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  const label = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === today.getFullYear() ? label : `${label} ${d.getFullYear()}`;
}

export function timeLabel(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Clé de regroupement par jour local (AAAA-MM-JJ). */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Lit « JJ/MM/AAAA » ; renvoie null si la date est invalide (ou future, sauf `allowFuture`). */
export function parseDayInput(text: string, now: Date = new Date(), allowFuture = false): Date | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [day, month, year] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const d = new Date(year, month, day, 12, 0);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
  if (!allowFuture && startOfDay(d) > startOfDay(now)) return null;
  return d;
}

export function formatDayInput(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** « AAAA-MM-JJ » (colonnes date du serveur), en heure locale. */
export function toDateOnly(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** « 30 juin 2027 » à partir de « AAAA-MM-JJ » ou d'un horodatage. */
export function longDate(value: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
