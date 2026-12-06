import fs from 'node:fs';
import path from 'node:path';

import { ROUTES } from '@/navigation/routes';

const appDir = path.join(__dirname, '..', 'app');

/** Chemin vu par l'utilisateur, déduit du fichier (groupes retirés, index retiré). */
function pathFromFile(file: string): string {
  const segments = file
    .split('/')
    .filter((s) => !(s.startsWith('(') && s.endsWith(')')))
    .filter((s) => s !== 'index');
  return '/' + segments.join('/');
}

describe('catalogue des routes', () => {
  it('compte 39 routes réparties comme dans le document de revue', () => {
    expect(ROUTES).toHaveLength(39);
    const count = (group: string) => ROUTES.filter((r) => r.group === group).length;
    expect(count('acces')).toBe(10);
    expect(count('onglets')).toBe(5);
    expect(count('pages')).toBe(17);
    expect(count('feuilles')).toBe(7);
  });

  it('a des identifiants et des chemins uniques', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
    expect(new Set(ROUTES.map((r) => r.path)).size).toBe(ROUTES.length);
  });

  it.each(ROUTES.map((r) => [r.id, r] as const))('%s a son fichier et le bon chemin', (_id, route) => {
    expect(fs.existsSync(path.join(appDir, `${route.file}.tsx`))).toBe(true);
    expect(pathFromFile(route.file)).toBe(route.path);
  });

  it('ne pointe que vers des routes existantes', () => {
    const patterns = ROUTES.map((r) => new RegExp('^' + r.path.replace(/\[[^\]]+\]/g, '[^/]+') + '$'));
    for (const route of ROUTES) {
      for (const link of route.links) {
        expect({ from: route.id, to: link.href, ok: patterns.some((p) => p.test(link.href)) }).toEqual({
          from: route.id,
          to: link.href,
          ok: true,
        });
      }
    }
  });

  it('rend chaque route accessible depuis le démarrage', () => {
    const tabs = ['/home', '/transactions', '/budgets', '/profile', '/add'];
    // Comme Expo Router, une route statique (/goals/new) passe avant une route dynamique (/goals/[id]).
    const match = (href: string) =>
      ROUTES.find((r) => r.path === href) ??
      ROUTES.find((r) => new RegExp('^' + r.path.replace(/\[[^\]]+\]/g, '[^/]+') + '$').test(href));
    const seen = new Set<string>(['splash']);
    const queue = ['splash'];
    while (queue.length) {
      const id = queue.shift();
      const current = ROUTES.find((r) => r.id === id)!;
      const next = current.links.map((l) => l.href);
      // Une fois dans les onglets, la barre du bas mène aux 4 onglets et au bouton +.
      if (current.group === 'onglets') next.push(...tabs);
      for (const href of next) {
        const target = match(href);
        if (target && !seen.has(target.id)) {
          seen.add(target.id);
          queue.push(target.id);
        }
      }
    }
    expect(ROUTES.filter((r) => !seen.has(r.id)).map((r) => r.id)).toEqual([]);
  });
});
