/**
 * Code PIN de déverrouillage local. Le PIN n'est jamais stocké : seul un condensé salé
 * (SHA-256 itéré) l'est, dans le stockage chiffré, rattaché à l'utilisateur.
 * Après 5 échecs, le déverrouillage par PIN est bloqué 5 minutes.
 */

export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 5 * 60 * 1000;
export const PIN_HASH_ROUNDS = 2000;

export type PinRecord = { userId: string; salt: string; hash: string; rounds: number };
export type PinAttempts = { failures: number; lockedUntil: number | null };

export type Digest = (input: string) => Promise<string>;

export async function hashPin(pin: string, salt: string, digest: Digest, rounds = PIN_HASH_ROUNDS): Promise<string> {
  let value = `${salt}:${pin}`;
  for (let i = 0; i < rounds; i++) value = await digest(`${salt}:${value}`);
  return value;
}

export async function createPinRecord(userId: string, pin: string, salt: string, digest: Digest): Promise<PinRecord> {
  return { userId, salt, hash: await hashPin(pin, salt, digest), rounds: PIN_HASH_ROUNDS };
}

/** Comparaison en temps constant pour ne rien révéler par la durée. */
export function sameDigest(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkPin(record: PinRecord, pin: string, digest: Digest): Promise<boolean> {
  return sameDigest(await hashPin(pin, record.salt, digest, record.rounds), record.hash);
}

export const NO_ATTEMPTS: PinAttempts = { failures: 0, lockedUntil: null };

/** Millisecondes restantes de blocage, ou 0. */
export function lockoutRemaining(attempts: PinAttempts, now: number): number {
  return attempts.lockedUntil && attempts.lockedUntil > now ? attempts.lockedUntil - now : 0;
}

export function registerFailure(attempts: PinAttempts, now: number): PinAttempts {
  const failures = attempts.failures + 1;
  if (failures >= MAX_PIN_ATTEMPTS) return { failures: 0, lockedUntil: now + PIN_LOCKOUT_MS };
  return { failures, lockedUntil: null };
}

export function attemptsLeft(attempts: PinAttempts): number {
  return MAX_PIN_ATTEMPTS - attempts.failures;
}
