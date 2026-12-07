import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { PIN_LENGTH, firstName } from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { LinkButton } from '@/components/form';
import { PinDots, PinPad } from '@/components/PinPad';
import { colors, fonts } from '@/theme/tokens';

function minutes(ms: number) {
  const m = Math.ceil(ms / 60000);
  return m <= 1 ? '1 minute' : `${m} minutes`;
}

/** Écran de verrouillage : code PIN ou biométrie. Les montants restent masqués derrière. */
export default function LockScreen() {
  const insets = useSafeAreaInsets();
  const { fullName, biometricEnabled, unlockWithPin, unlockWithBiometric, pinBlockedFor, signOut } = useAuth();
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [blockedMs, setBlockedMs] = useState(0);
  const [busy, setBusy] = useState(false);

  const tryBiometric = useCallback(() => {
    if (biometricEnabled) unlockWithBiometric();
  }, [biometricEnabled, unlockWithBiometric]);

  useEffect(() => {
    pinBlockedFor().then(setBlockedMs);
    tryBiometric();
  }, [pinBlockedFor, tryBiometric]);

  useEffect(() => {
    if (blockedMs <= 0) return;
    const t = setTimeout(() => pinBlockedFor().then(setBlockedMs), 15_000);
    return () => clearTimeout(t);
  }, [blockedMs, pinBlockedFor]);

  const onDigit = async (d: string) => {
    const next = (value + d).slice(0, PIN_LENGTH);
    setValue(next);
    setMessage(null);
    if (next.length < PIN_LENGTH) return;
    setBusy(true);
    const result = await unlockWithPin(next);
    setBusy(false);
    setValue('');
    if (result.ok) return;
    if (result.reason === 'blocked') setBlockedMs(result.remainingMs);
    else setMessage(`Code incorrect. ${result.attemptsLeft} essai${result.attemptsLeft > 1 ? 's' : ''} restant${result.attemptsLeft > 1 ? 's' : ''}.`);
  };

  const name = firstName(fullName);
  const blocked = blockedMs > 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]}>
      <StatusBar style="light" />
      <BrandMark size={58} />
      <AppText style={styles.brand}>RELIO</AppText>
      <AppText accessibilityRole="header" style={styles.hello}>
        {name ? `Bonjour ${name}` : 'Bonjour'}
      </AppText>
      <AppText style={styles.sub}>Vos données restent masquées avant déverrouillage.</AppText>
      <PinDots length={PIN_LENGTH} filled={value.length} tone="dark" error={!!message} />
      <AppText variant="label" style={[styles.message, blocked && styles.warning]} accessibilityLiveRegion="polite">
        {blocked
          ? `Trop de tentatives. Réessayez dans ${minutes(blockedMs)} ou utilisez votre mot de passe.`
          : (message ?? ' ')}
      </AppText>
      <View style={styles.flex} />
      <PinPad
        tone="dark"
        disabled={busy || blocked}
        onDigit={onDigit}
        onDelete={() => setValue(value.slice(0, -1))}
        extra={biometricEnabled ? { icon: 'fingerprint', label: 'Déverrouiller avec la biométrie', onPress: tryBiometric } : undefined}
      />
      <LinkButton label="Utiliser mon mot de passe" color="rgba(255,255,255,0.8)" onPress={signOut} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.primaryDark, alignItems: 'center', paddingHorizontal: 24 },
  brand: { fontFamily: fonts.bold, fontSize: 12.5, letterSpacing: 0.8, color: 'rgba(255,255,255,0.7)', marginTop: 14 },
  hello: { fontFamily: fonts.extrabold, fontSize: 24, letterSpacing: -0.7, color: colors.textOnPrimary, marginTop: 22 },
  sub: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 8, textAlign: 'center' },
  message: { color: '#F3B4A8', textAlign: 'center', minHeight: 36 },
  warning: { color: colors.accent },
});
