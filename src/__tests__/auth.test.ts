import { createHash } from 'node:crypto';

import { authErrorMessage, classifyAuthError } from '@/auth/errors';
import { resolveRedirect, type GateState } from '@/auth/gate';
import {
  MAX_PIN_ATTEMPTS,
  NO_ATTEMPTS,
  PIN_LOCKOUT_MS,
  attemptsLeft,
  checkPin,
  createPinRecord,
  lockoutRemaining,
  registerFailure,
  sameDigest,
} from '@/auth/pin';
import {
  firstName,
  normalizeEmail,
  validateEmail,
  validateOtp,
  validatePassword,
  validatePasswordConfirmation,
  validatePin,
} from '@/auth/validation';
import { CHUNK_SIZE, createChunkedStorage, safeKey } from '@/lib/secureStorage';

const sha256 = async (s: string) => createHash('sha256').update(s).digest('hex');

describe('validation des champs', () => {
  it('normalise et valide les adresses e-mail', () => {
    expect(normalizeEmail('  Aminata.Kone@Mail.CI ')).toBe('aminata.kone@mail.ci');
    expect(validateEmail('aminata@mail.ci')).toBeNull();
    expect(validateEmail('')).toBe('Ce champ est obligatoire.');
    expect(validateEmail('aminata@mail')).toBe('Adresse e-mail invalide.');
  });

  it('exige un mot de passe d’au moins 8 caractères avec lettre et chiffre', () => {
    expect(validatePassword('abc12345')).toBeNull();
    expect(validatePassword('abc123')).toBe('Au moins 8 caractères.');
    expect(validatePassword('abcdefgh')).toBe('Au moins une lettre et un chiffre.');
    expect(validatePassword('12345678')).toBe('Au moins une lettre et un chiffre.');
    expect(validatePasswordConfirmation('abc12345', 'abc12346')).toBe('Les deux mots de passe ne correspondent pas.');
  });

  it('valide le code à 6 chiffres reçu par e-mail', () => {
    expect(validateOtp('123456')).toBeNull();
    expect(validateOtp('12345')).not.toBeNull();
    expect(validateOtp('12a456')).not.toBeNull();
  });

  it('refuse les codes PIN trop simples', () => {
    expect(validatePin('482915')).toBeNull();
    expect(validatePin('111111')).toBe('Évitez les chiffres tous identiques.');
    expect(validatePin('123456')).toBe('Évitez les suites comme 123456.');
    expect(validatePin('654321')).toBe('Évitez les suites comme 123456.');
    expect(validatePin('1234')).not.toBeNull();
  });

  it('extrait le prénom', () => {
    expect(firstName('  Aminata Koné ')).toBe('Aminata');
    expect(firstName('')).toBeNull();
    expect(firstName(null)).toBeNull();
  });
});

describe('messages d’erreur', () => {
  it('reconnaît les erreurs Supabase Auth courantes', () => {
    expect(classifyAuthError({ code: 'invalid_credentials' })).toBe('identifiants');
    expect(classifyAuthError({ message: 'Email not confirmed' })).toBe('email_non_confirme');
    expect(classifyAuthError({ code: 'otp_expired' })).toBe('code_invalide');
    expect(classifyAuthError({ code: 'over_email_send_rate_limit' })).toBe('trop_de_demandes');
    expect(classifyAuthError({ status: 429 })).toBe('trop_de_demandes');
    expect(classifyAuthError({ code: 'user_already_exists' })).toBe('compte_existant');
    expect(classifyAuthError({ name: 'AuthRetryableFetchError', message: 'Network request failed' })).toBe('hors_ligne');
    expect(classifyAuthError({ code: 'quelque_chose' })).toBe('inconnue');
  });

  it('répond en français', () => {
    expect(authErrorMessage({ code: 'invalid_credentials' })).toBe('Adresse e-mail ou mot de passe incorrect.');
  });
});

describe('code PIN', () => {
  it('ne stocke qu’un condensé salé et vérifie le bon code', async () => {
    const record = await createPinRecord('user-a', '482915', 'sel', sha256);
    expect(record.hash).not.toContain('482915');
    expect(await checkPin(record, '482915', sha256)).toBe(true);
    expect(await checkPin(record, '482916', sha256)).toBe(false);
  });

  it('change de condensé avec le sel', async () => {
    const a = await createPinRecord('u', '482915', 'sel-a', sha256);
    const b = await createPinRecord('u', '482915', 'sel-b', sha256);
    expect(a.hash).not.toBe(b.hash);
  });

  it('bloque 5 minutes après 5 échecs', () => {
    let attempts = NO_ATTEMPTS;
    const now = 1_000_000;
    for (let i = 1; i < MAX_PIN_ATTEMPTS; i++) {
      attempts = registerFailure(attempts, now);
      expect(lockoutRemaining(attempts, now)).toBe(0);
      expect(attemptsLeft(attempts)).toBe(MAX_PIN_ATTEMPTS - i);
    }
    attempts = registerFailure(attempts, now);
    expect(lockoutRemaining(attempts, now)).toBe(PIN_LOCKOUT_MS);
    expect(lockoutRemaining(attempts, now + PIN_LOCKOUT_MS + 1)).toBe(0);
  });

  it('compare les condensés sans court-circuit', () => {
    expect(sameDigest('abc', 'abc')).toBe(true);
    expect(sameDigest('abc', 'abd')).toBe(false);
    expect(sameDigest('abc', 'abcd')).toBe(false);
  });
});

describe('règle d’accès', () => {
  const base: GateState = { ready: true, signedIn: false, onboarded: false, hasPin: false, locked: false, recovering: false };

  it('attend la lecture de la session', () => {
    expect(resolveRedirect({ ...base, ready: false }, '/home')).toBeNull();
  });

  it('envoie un nouveau visiteur vers la présentation, un habitué vers la connexion', () => {
    expect(resolveRedirect(base, '/splash')).toBe('/onboarding');
    expect(resolveRedirect({ ...base, onboarded: true }, '/splash')).toBe('/login');
    expect(resolveRedirect({ ...base, onboarded: true }, '/home')).toBe('/login');
    expect(resolveRedirect(base, '/register')).toBeNull();
    expect(resolveRedirect(base, '/legal')).toBeNull();
  });

  it('impose la création du code PIN après la première connexion', () => {
    const s = { ...base, signedIn: true };
    expect(resolveRedirect(s, '/home')).toBe('/biometric-setup');
    expect(resolveRedirect(s, '/biometric-setup')).toBeNull();
  });

  it('verrouille l’appli tant que le PIN ou la biométrie n’ont pas été saisis', () => {
    const s = { ...base, signedIn: true, hasPin: true, locked: true };
    expect(resolveRedirect(s, '/home')).toBe('/lock');
    expect(resolveRedirect(s, '/transactions/demo')).toBe('/lock');
    expect(resolveRedirect(s, '/lock')).toBeNull();
  });

  it('ouvre l’appli une fois déverrouillée', () => {
    const s = { ...base, signedIn: true, hasPin: true, locked: false };
    expect(resolveRedirect(s, '/lock')).toBe('/home');
    expect(resolveRedirect(s, '/login')).toBe('/home');
    expect(resolveRedirect(s, '/home')).toBeNull();
    expect(resolveRedirect(s, '/legal')).toBeNull();
    expect(resolveRedirect(s, '/biometric-setup')).toBeNull();
  });

  it('garde l’utilisateur sur la réinitialisation en cours', () => {
    const s = { ...base, signedIn: true, recovering: true };
    expect(resolveRedirect(s, '/home')).toBe('/reset-password');
    expect(resolveRedirect(s, '/reset-password')).toBeNull();
  });
});

describe('stockage chiffré découpé', () => {
  function memory() {
    const map = new Map<string, string>();
    return {
      map,
      backend: {
        getItem: async (k: string) => map.get(k) ?? null,
        setItem: async (k: string, v: string) => void map.set(k, v),
        removeItem: async (k: string) => void map.delete(k),
      },
    };
  }

  it('garde les petites valeurs telles quelles', async () => {
    const { map, backend } = memory();
    const store = createChunkedStorage(backend);
    await store.setItem('relio.pin', 'abc');
    expect(await store.getItem('relio.pin')).toBe('abc');
    expect(map.size).toBe(1);
  });

  it('découpe une session longue et la reconstitue', async () => {
    const { map, backend } = memory();
    const store = createChunkedStorage(backend);
    const session = 'x'.repeat(CHUNK_SIZE * 2 + 10);
    await store.setItem('sb-wppxliwjbrnrougrdmos-auth-token', session);
    expect(map.size).toBe(4);
    for (const value of map.values()) expect(value.length).toBeLessThanOrEqual(CHUNK_SIZE);
    expect(await store.getItem('sb-wppxliwjbrnrougrdmos-auth-token')).toBe(session);
  });

  it('efface tous les morceaux et remplace proprement', async () => {
    const { map, backend } = memory();
    const store = createChunkedStorage(backend);
    await store.setItem('k', 'y'.repeat(CHUNK_SIZE * 3));
    await store.setItem('k', 'court');
    expect(map.size).toBe(1);
    expect(await store.getItem('k')).toBe('court');
    await store.removeItem('k');
    expect(map.size).toBe(0);
  });

  it('considère absente une valeur incomplète', async () => {
    const { map, backend } = memory();
    const store = createChunkedStorage(backend);
    await store.setItem('k', 'z'.repeat(CHUNK_SIZE + 5));
    map.delete('k.1');
    expect(await store.getItem('k')).toBeNull();
  });

  it('rend les clés compatibles avec SecureStore', () => {
    expect(safeKey('sb-abc-auth-token')).toBe('sb-abc-auth-token');
    expect(safeKey('a:b/c')).toBe('a_b_c');
  });
});
