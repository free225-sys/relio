import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { OTP_LENGTH, validateOtp } from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { AuthHeader, AuthScreen, Banner, CodeInput, LinkButton } from '@/components/form';
import { colors } from '@/theme/tokens';

const RESEND_DELAY_S = 60;

export default function VerifyScreen() {
  const { verifySignup, resendSignup } = useAuth();
  const { email = '', resend } = useLocalSearchParams<{ email?: string; resend?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(resend ? 0 : RESEND_DELAY_S);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (value = code) => {
    const invalid = validateOtp(value);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    setBanner(null);
    const result = await verifySignup(email, value);
    setBusy(false);
    if (!result.ok) {
      setBanner({ tone: result.kind === 'hors_ligne' ? 'info' : 'error', text: result.message });
      setCode('');
    }
    // Succès : la règle d'accès mène à la création du code PIN.
  };

  const sendAgain = async () => {
    setBanner(null);
    const result = await resendSignup(email);
    if (result.ok) {
      setBanner({ tone: 'success', text: 'Nouveau code envoyé. Vérifiez votre boîte de réception et les indésirables.' });
      setWait(RESEND_DELAY_S);
    } else setBanner({ tone: 'error', text: result.message });
  };

  return (
    <AuthScreen back>
      <AuthHeader
        title="Vérifiez votre e-mail"
        subtitle={`Saisissez le code à ${OTP_LENGTH} chiffres envoyé à ${email || 'votre adresse e-mail'}.`}
      />
      {banner && <Banner tone={banner.tone} text={banner.text} />}
      <CodeInput
        length={OTP_LENGTH}
        value={code}
        error={error}
        onChange={(v) => {
          setCode(v);
          setError(null);
          if (v.length === OTP_LENGTH) submit(v);
        }}
      />
      <Button label={busy ? 'Vérification…' : 'Valider le code'} loading={busy} onPress={() => submit()} />
      <View style={styles.row}>
        {wait > 0 ? (
          <AppText variant="label" color={colors.textSecondary}>
            Renvoyer le code dans {wait} s
          </AppText>
        ) : (
          <LinkButton label="Renvoyer le code" onPress={sendAgain} />
        )}
      </View>
      <View style={styles.row}>
        <LinkButton label="Changer d’adresse e-mail" color={colors.textSecondary} onPress={() => router.replace('/register')} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', marginTop: 8 },
});
