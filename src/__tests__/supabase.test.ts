import fs from 'node:fs';
import path from 'node:path';

const URL = 'https://wppxliwjbrnrougrdmos.supabase.co';
const KEY = 'sb_publishable_test';

function load() {
  let mod!: typeof import('@/lib/supabase');
  jest.isolateModules(() => {
    // Rechargement isolé du module pour relire les variables d'environnement.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@/lib/supabase');
  });
  return mod;
}

function fakeFetch(impl: (url: string, init?: RequestInit) => Promise<Partial<Response>>) {
  return jest.fn(impl) as unknown as typeof fetch;
}

describe('branchement Supabase', () => {
  const saved = { ...process.env };

  beforeEach(() => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = URL;
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = KEY;
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  it('crée le client et lit la référence du projet', () => {
    const { supabase, isSupabaseConfigured, supabaseProjectRef } = load();
    expect(isSupabaseConfigured).toBe(true);
    expect(supabase).not.toBeNull();
    expect(supabaseProjectRef).toBe('wppxliwjbrnrougrdmos');
  });

  it('appelle le contrôle de santé Auth avec la clé publique', async () => {
    const { checkSupabaseHealth } = load();
    const f = fakeFetch(async () => ({ ok: true, status: 200, json: async () => ({ name: 'GoTrue' }) }));
    await expect(checkSupabaseHealth(f)).resolves.toEqual({ state: 'joignable', service: 'GoTrue' });
    const [url, init] = (f as unknown as jest.Mock).mock.calls[0];
    expect(url).toBe(`${URL}/auth/v1/health`);
    expect(init.headers).toEqual({ apikey: KEY });
  });

  it('signale une clé refusée', async () => {
    const { checkSupabaseHealth } = load();
    const f = fakeFetch(async () => ({ ok: false, status: 401 }));
    await expect(checkSupabaseHealth(f)).resolves.toEqual({ state: 'refuse', status: 401 });
  });

  it('signale un réseau injoignable', async () => {
    const { checkSupabaseHealth } = load();
    const f = fakeFetch(async () => {
      throw new Error('Network request failed');
    });
    await expect(checkSupabaseHealth(f)).resolves.toEqual({ state: 'injoignable', message: 'Network request failed' });
  });

  it('ne versionne jamais une clé secrète', () => {
    const env = fs.readFileSync(path.join(__dirname, '..', '..', '.env'), 'utf8');
    const values = env.split('\n').filter((line) => line && !line.startsWith('#'));
    expect(values.join('\n')).not.toMatch(/sb_secret_|service_role/);
  });
});
