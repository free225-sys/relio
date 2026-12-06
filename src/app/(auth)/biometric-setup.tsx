import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { PIN_LENGTH, validatePin } from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner } from '@/components/form';
import { Icon } from '@/components/Icon';
import { PinDots, PinPad } from '@/components/PinPad';
import { colors, fonts } from '@/theme/tokens';

type Step = 'pin' | 'confirm' | 'bio';

/**
 * Sécurité de l'appareil après la première connexion : création du code PIN
 * (obligatoire, il protège l'appli quand elle se verrouille), puis biométrie en option.
 */
export default function BiometricSetupScreen() {
  const insets = useSafeAreaInsets();
  const { hasPin, setPin, biometricAvailable, enableBiometric } = useAuth();
  const [step, setStep] = useState<Step>(hasPin ? 'bio' : 'pin');
  const [first, setFirst] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [bioReady, setBioReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    biometricAvailable().then(setBioReady);
  }, [biometricAvailable]);

  const finish = () => router.replace('/home');

  const onDigit = async (d: string) => {
    const next = (value + d).slice(0, PIN_LENGTH);
    setValue(next);
    setError(null);
    if (next.length < PIN_LENGTH) return;
    if (step === 'pin') {
      const invalid = validatePin(next);
      if (invalid) {
        setError(invalid);
        setValue('');
        return;
      }
      setFirst(next);
      setValue('');
      setStep('confirm');
      return;
    }
    if (next !== first) {
      setError('Les deux codes ne correspondent pas. Recommencez.');
      setFirst('');
      setValue('');
      setStep('pin');
      return;
    }
    setBusy(true);
    await setPin(next);
    setBusy(false);
    if (bioReady) setStep('bio');
    else finish();
  };

  if (step === 'bio') {
    return (
      <View style={[styles.screen, styles.centered, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.middle}>
          <View style={styles.badge}>
            <Icon name="fingerprint" size={44} color={colors.primary} />
          </View>
          <AppText accessibilityRole="header" style={styles.title}>
            Activer la connexion biométrique ?
          </AppText>
          <AppText color={colors.textSecondary} style={styles.text}>
            Accédez plus rapidement à RELIO avec votre empreinte digitale ou la reconnaissance faciale. Votre code PIN reste
            toujours disponible.
          </AppText>
          {bioReady === false && (
            <View style={styles.note}>
              <Banner tone="info" text="Aucune empreinte ou reconnaissance faciale n’est configurée sur ce téléphone." />
            </View>
          )}
        </View>
        <Button
          label="Activer"
          disabled={!bioReady}
          onPress={async () => {
            if (await enableBiometric()) finish();
          }}
          style={styles.full}
        />
        <Button label="Plus tard" variant="ghost" onPress={finish} style={styles.full} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 28 }]}>
      <View style={styles.centered}>
        <View style={styles.badge}>
          <Icon name="lock" size={40} color={colors.primary} />
        </View>
        <AppText accessibilityRole="header" style={styles.title}>
          {step === 'pin' ? 'Créez votre code PIN' : 'Confirmez votre code PIN'}
        </AppText>
        <AppText color={colors.textSecondary} style={styles.text}>
          {step === 'pin'
            ? `${PIN_LENGTH} chiffres pour déverrouiller RELIO sur ce téléphone.`
            : 'Saisissez le même code une seconde fois.'}
        </AppText>
        <PinDots length={PIN_LENGTH} filled={value.length} error={!!error} />
        {error ? (
          <AppText variant="label" color={colors.danger} style={styles.error}>
            {error}
          </AppText>
        ) : (
          <View style={styles.errorSpace} />
        )}
      </View>
      <View style={styles.flex} />
      <PinPad onDigit={onDigit} onDelete={() => setValue(value.slice(0, -1))} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: 24 },
  centered: { alignItems: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 86, height: 86, borderRadius: 30, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.6, color: colors.text, marginTop: 24, textAlign: 'center' },
  text: { fontSize: 13.5, lineHeight: 21, textAlign: 'center', marginTop: 10, maxWidth: 300 },
  note: { marginTop: 20, alignSelf: 'stretch' },
  error: { textAlign: 'center', minHeight: 20 },
  errorSpace: { height: 20 },
  full: { alignSelf: 'stretch', marginTop: 10 },
});
