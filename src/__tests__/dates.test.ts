import { dayKey, dayLabel, formatDayInput, monthLabel, monthRange, parseDayInput } from '@/lib/dates';

describe('dates', () => {
  const now = new Date(2026, 11, 6, 15, 30);

  it('nomme les jours', () => {
    expect(dayLabel(new Date(2026, 11, 6, 8).toISOString(), now)).toBe('Aujourd’hui');
    expect(dayLabel(new Date(2026, 11, 5, 23).toISOString(), now)).toBe('Hier');
    expect(dayLabel(new Date(2026, 10, 9, 12).toISOString(), now)).toBe('9 novembre');
    expect(dayLabel(new Date(2025, 0, 2, 12).toISOString(), now)).toBe('2 janvier 2025');
  });

  it('borne un mois, y compris décembre', () => {
    const r = monthRange(2026, 11);
    expect(new Date(r.from).getMonth()).toBe(11);
    expect(new Date(r.to).getFullYear()).toBe(2027);
    expect(monthLabel(2026, 11)).toBe('Décembre 2026');
  });

  it('lit une date JJ/MM/AAAA et refuse le futur ou l’invalide', () => {
    expect(parseDayInput('05/12/2026', now)?.getDate()).toBe(5);
    expect(parseDayInput('31/02/2026', now)).toBeNull();
    expect(parseDayInput('07/12/2026', now)).toBeNull();
    expect(parseDayInput('2026-12-05', now)).toBeNull();
    expect(formatDayInput(new Date(2026, 0, 3, 12).toISOString())).toBe('03/01/2026');
    expect(dayKey(new Date(2026, 0, 3, 12).toISOString())).toBe('2026-01-03');
  });
});
