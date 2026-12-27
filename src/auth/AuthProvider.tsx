import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { authErrorMessage, classifyAuthError, type AuthErrorKind } from '@/auth/errors';
import {
  NO_ATTEMPTS,
  attemptsLeft,
  checkPin,
  createPinRecord,
  lockoutRemaining,
  registerFailure,
  type PinAttempts,
  type PinRecord,
} from '@/auth/pin';
import { normalizeEmail } from '@/auth/validation';
import { purgeExports, purgeOldExports } from '@/data/exportFiles';
import { secureStorage } from '@/lib/secureStorage';
import { supabase } from '@/lib/supabase';

/** Verrouillage automatique après ce délai en arrière-plan (par défaut ; réglable dans Sécurité). */
export const LOCK_AFTER_BACKGROUND_MS = 30_000;
export const LOCK_DELAY_CHOICES: { ms: number; label: string }[] = [
  { ms: 0, label: 'Immédiat' },
  { ms: 30_000, label: '30 s' },
  { ms: 60_000, label: '1 min' },
  { ms: 300_000, label: '5 min' },
];
const KEY_LOCK_DELAY = 'relio.lockDelay';

const KEY_ONBOARDED = 'relio.onboarded';
const KEY_PIN = 'relio.pin';
const KEY_PIN_ATTEMPTS = 'relio.pin.attempts';
const KEY_BIOMETRIC = 'relio.biometric';

export type ActionResult = { ok: true } | { ok: false; kind: AuthErrorKind; message: string };

export type UnlockResult =
  | { ok: true }
  | { ok: false; reason: 'wrong'; attemptsLeft: number }
  | { ok: false; reason: 'blocked'; remainingMs: number };

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  fullName: string | null;
  onboarded: boolean;
  hasPin: boolean;
  locked: boolean;
  recovering: boolean;
  biometricEnabled: boolean;
  completeOnboarding(): Promise<void>;
  signUp(input: { fullName: string; email: string; password: string }): Promise<ActionResult>;
  verifySignup(email: string, code: string): Promise<ActionResult>;
  resendSignup(email: string): Promise<ActionResult>;
  signIn(email: string, password: string): Promise<ActionResult>;
  requestPasswordReset(email: string): Promise<ActionResult>;
  resetPassword(email: string, code: string, newPassword: string): Promise<ActionResult>;
  setPin(pin: string): Promise<void>;
  biometricAvailable(): Promise<boolean>;
  enableBiometric(): Promise<boolean>;
  unlockWithPin(pin: string): Promise<UnlockResult>;
  unlockWithBiometric(): Promise<boolean>;
  pinBlockedFor(): Promise<number>;
  signOut(): Promise<void>;
  email: string | null;
  lockDelayMs: number;
  setLockDelay(ms: number): Promise<void>;
  disableBiometric(): Promise<void>;
  updateFullName(name: string): Promise<ActionResult>;
  changePassword(current: string, next: string): Promise<ActionResult>;
  deleteAccount(): Promise<ActionResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const digest = (input: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input);

function fail(error: unknown): ActionResult {
  const e = error as { code?: string; message?: string; status?: number; name?: string };
  return { ok: false, kind: classifyAuthError(e), message: authErrorMessage(e) };
}

const NOT_CONFIGURED: ActionResult = {
  ok: false,
  kind: 'inconnue',
  message: 'Le service n’est pas configuré dans cette version de l’appli.',
};

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await secureStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const [pinRecord, setPinRecord] = useState<PinRecord | null>(null);
  const [biometricUser, setBiometricUser] = useState<string | null>(null);
  const [locked, setLocked] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const backgroundSince = useRef<number | null>(null);
  const [lockDelayMs, setLockDelayMs] = useState(LOCK_AFTER_BACKGROUND_MS);
  const lockDelayRef = useRef(LOCK_AFTER_BACKGROUND_MS);

  const userId = session?.user.id ?? null;
  const hasPin = !!userId && pinRecord?.userId === userId;
  const biometricEnabled = !!userId && biometricUser === userId;

  // Chargement initial : session, présentation déjà vue, PIN, biométrie.
  useEffect(() => {
    let active = true;
    (async () => {
      const [seen, pin, bio, current, delay] = await Promise.all([
        AsyncStorage.getItem(KEY_ONBOARDED).catch(() => null),
        readJson<PinRecord>(KEY_PIN),
        secureStorage.getItem(KEY_BIOMETRIC).catch(() => null),
        supabase ? supabase.auth.getSession().then((r) => r.data.session).catch(() => null) : Promise.resolve(null),
        AsyncStorage.getItem(KEY_LOCK_DELAY).catch(() => null),
      ]);
      if (!active) return;
      if (delay !== null && Number.isFinite(Number(delay))) {
        setLockDelayMs(Number(delay));
        lockDelayRef.current = Number(delay);
      }
      setOnboarded(seen === '1');
      setPinRecord(pin);
      setBiometricUser(bio);
      setSession(current);
      // Au lancement, une session existante doit être déverrouillée.
      setLocked(true);
      setReady(true);
    })();
    const sub = supabase?.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  // Exports CSV oubliés dans le cache : effacés au lancement et au retour dans l'appli.
  // Arrière-plan : rafraîchissement de session suspendu, verrouillage après le délai choisi.
  useEffect(() => {
    purgeOldExports();
    const onChange = (state: AppStateStatus) => {
      if (state === 'active') {
        supabase?.auth.startAutoRefresh();
        purgeOldExports();
        const since = backgroundSince.current;
        backgroundSince.current = null;
        if (since !== null && Date.now() - since >= lockDelayRef.current) setLocked(true);
      } else if (state === 'background') {
        supabase?.auth.stopAutoRefresh();
        backgroundSince.current = Date.now();
      }
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  const completeOnboarding = useCallback(async () => {
    setOnboarded(true);
    await AsyncStorage.setItem(KEY_ONBOARDED, '1').catch(() => undefined);
  }, []);

  const signUp = useCallback<AuthContextValue['signUp']>(async ({ fullName, email, password }) => {
    if (!supabase) return NOT_CONFIGURED;
    const { data, error } = await supabase.auth.signUp({
      email: normalizeEmail(email),
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) return fail(error);
    // Adresse déjà inscrite : Supabase renvoie un utilisateur sans identité.
    if (data.user && data.user.identities?.length === 0) return fail({ code: 'user_already_exists' });
    return { ok: true };
  }, []);

  const verifySignup = useCallback<AuthContextValue['verifySignup']>(async (email, code) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.verifyOtp({ email: normalizeEmail(email), token: code, type: 'email' });
    if (error) return fail(error);
    // Première connexion sur cet appareil : pas de verrou tant que le PIN n'est pas créé.
    setLocked(false);
    return { ok: true };
  }, []);

  const resendSignup = useCallback<AuthContextValue['resendSignup']>(async (email) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.resend({ type: 'signup', email: normalizeEmail(email) });
    return error ? fail(error) : { ok: true };
  }, []);

  const signIn = useCallback<AuthContextValue['signIn']>(async (email, password) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
    if (error) return fail(error);
    // Une connexion par mot de passe vaut déverrouillage.
    setLocked(false);
    return { ok: true };
  }, []);

  const requestPasswordReset = useCallback<AuthContextValue['requestPasswordReset']>(async (email) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email));
    return error ? fail(error) : { ok: true };
  }, []);

  const resetPassword = useCallback<AuthContextValue['resetPassword']>(async (email, code, newPassword) => {
    if (!supabase) return NOT_CONFIGURED;
    setRecovering(true);
    try {
      const verified = await supabase.auth.verifyOtp({ email: normalizeEmail(email), token: code, type: 'recovery' });
      if (verified.error) {
        if (!verified.data.session) setRecovering(false);
        return fail(verified.error);
      }
      const updated = await supabase.auth.updateUser({ password: newPassword });
      if (updated.error) return fail(updated.error);
      setLocked(false);
      setRecovering(false);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  }, []);

  const setPin = useCallback<AuthContextValue['setPin']>(
    async (pin) => {
      if (!userId) return;
      const salt = Array.from(Crypto.getRandomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
      const record = await createPinRecord(userId, pin, salt, digest);
      await secureStorage.setItem(KEY_PIN, JSON.stringify(record));
      await secureStorage.setItem(KEY_PIN_ATTEMPTS, JSON.stringify(NO_ATTEMPTS));
      setPinRecord(record);
      setLocked(false);
    },
    [userId],
  );

  const biometricAvailable = useCallback(async () => {
    try {
      return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
    } catch {
      return false;
    }
  }, []);

  const promptBiometric = useCallback(async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Déverrouiller RELIO',
        cancelLabel: 'Utiliser le code',
        disableDeviceFallback: true,
      });
      return result.success;
    } catch {
      return false;
    }
  }, []);

  const enableBiometric = useCallback(async () => {
    if (!userId || !(await biometricAvailable()) || !(await promptBiometric())) return false;
    await secureStorage.setItem(KEY_BIOMETRIC, userId);
    setBiometricUser(userId);
    return true;
  }, [userId, biometricAvailable, promptBiometric]);

  const pinBlockedFor = useCallback(async () => {
    const attempts = (await readJson<PinAttempts>(KEY_PIN_ATTEMPTS)) ?? NO_ATTEMPTS;
    return lockoutRemaining(attempts, Date.now());
  }, []);

  const unlockWithPin = useCallback<AuthContextValue['unlockWithPin']>(
    async (pin) => {
      if (!pinRecord || !hasPin) return { ok: false, reason: 'wrong', attemptsLeft: 0 };
      const now = Date.now();
      const attempts = (await readJson<PinAttempts>(KEY_PIN_ATTEMPTS)) ?? NO_ATTEMPTS;
      const remaining = lockoutRemaining(attempts, now);
      if (remaining > 0) return { ok: false, reason: 'blocked', remainingMs: remaining };
      if (await checkPin(pinRecord, pin, digest)) {
        await secureStorage.setItem(KEY_PIN_ATTEMPTS, JSON.stringify(NO_ATTEMPTS));
        setLocked(false);
        return { ok: true };
      }
      const next = registerFailure(attempts, now);
      await secureStorage.setItem(KEY_PIN_ATTEMPTS, JSON.stringify(next));
      const blocked = lockoutRemaining(next, now);
      return blocked > 0
        ? { ok: false, reason: 'blocked', remainingMs: blocked }
        : { ok: false, reason: 'wrong', attemptsLeft: attemptsLeft(next) };
    },
    [pinRecord, hasPin],
  );

  const unlockWithBiometric = useCallback(async () => {
    if (!biometricEnabled) return false;
    const ok = await promptBiometric();
    if (ok) setLocked(false);
    return ok;
  }, [biometricEnabled, promptBiometric]);

  /**
   * Déconnexion dans l'ordre de la stratégie de stockage (§8) : déconnexion Supabase
   * tentée, puis effacement local du PIN, de la biométrie, des tentatives et des exports CSV,
   * même si le serveur ne répond pas.
   */
  const signOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut({ scope: 'local' });
    } catch {
      // La session locale est effacée ci-dessous quoi qu'il arrive.
    }
    purgeExports();
    await Promise.all([
      secureStorage.removeItem(KEY_PIN),
      secureStorage.removeItem(KEY_PIN_ATTEMPTS),
      secureStorage.removeItem(KEY_BIOMETRIC),
    ]).catch(() => undefined);
    setPinRecord(null);
    setBiometricUser(null);
    setSession(null);
    setRecovering(false);
    setLocked(true);
  }, []);

  const setLockDelay = useCallback(async (ms: number) => {
    setLockDelayMs(ms);
    lockDelayRef.current = ms;
    await AsyncStorage.setItem(KEY_LOCK_DELAY, String(ms)).catch(() => undefined);
  }, []);

  const disableBiometric = useCallback(async () => {
    await secureStorage.removeItem(KEY_BIOMETRIC).catch(() => undefined);
    setBiometricUser(null);
  }, []);

  const updateFullName = useCallback<AuthContextValue['updateFullName']>(
    async (name) => {
      if (!supabase || !userId) return NOT_CONFIGURED;
      const fullName = name.trim();
      const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
      if (error) return fail(error);
      // Le profil serveur suit (sans bloquer si la ligne n'existe pas).
      await supabase.from('profiles').update({ full_name: fullName }).eq('user_id', userId);
      return { ok: true };
    },
    [userId],
  );

  const changePassword = useCallback<AuthContextValue['changePassword']>(
    async (current, next) => {
      const email = session?.user.email;
      if (!supabase || !email) return NOT_CONFIGURED;
      // Vérifie l'ancien mot de passe avant de le remplacer.
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) return fail(check.error);
      const { error } = await supabase.auth.updateUser({ password: next });
      return error ? fail(error) : { ok: true };
    },
    [session],
  );

  /** Suppression définitive (migration 0003) puis effacement local, comme une déconnexion. */
  const deleteAccount = useCallback<AuthContextValue['deleteAccount']>(async () => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return fail(error);
    await signOut();
    return { ok: true };
  }, [signOut]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      fullName: (session?.user.user_metadata?.full_name as string | undefined) ?? null,
      onboarded,
      hasPin,
      locked,
      recovering,
      biometricEnabled,
      completeOnboarding,
      signUp,
      verifySignup,
      resendSignup,
      signIn,
      requestPasswordReset,
      resetPassword,
      setPin,
      biometricAvailable,
      enableBiometric,
      unlockWithPin,
      unlockWithBiometric,
      pinBlockedFor,
      signOut,
      email: session?.user.email ?? null,
      lockDelayMs,
      setLockDelay,
      disableBiometric,
      updateFullName,
      changePassword,
      deleteAccount,
    }),
    [
      ready, session, onboarded, hasPin, locked, recovering, biometricEnabled, completeOnboarding, signUp,
      verifySignup, resendSignup, signIn, requestPasswordReset, resetPassword, setPin, biometricAvailable,
      enableBiometric, unlockWithPin, unlockWithBiometric, pinBlockedFor, signOut, lockDelayMs, setLockDelay,
      disableBiometric, updateFullName, changePassword, deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>.');
  return ctx;
}
