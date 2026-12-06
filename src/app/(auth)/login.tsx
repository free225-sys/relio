import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { validateEmail } from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { AuthHeader, AuthScreen, Banner, type TextInputRef, LinkButton, TextField } from '@/components/form';
import { colors } from '@/theme/tokens';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ email?: string; notice?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [banner, setBanner] = useState<{ tone: 'error' | 'info' | 'warning' | 'success'; text: string } | null>(
    params.notice === 'password-updated' ? { tone: 'success', text: 'Mot de passe modifié. Connectez-vous.' } : null,
  );
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputRef>(null);

  const submit = async () => {
    const next = { email: validateEmail(email), password: password ? null : 'Ce champ est obligatoire.' };
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    setBanner(null);
    const result = await signIn(email, password);
    setBusy(false);
    if (result.ok) return; // la règle d'accès mène à la création du PIN ou à l'accueil
    if (result.kind === 'email_non_confirme') {
      router.push({ pathname: '/verify', params: { email, resend: '1' } });
      return;
    }
    setBanner({
      tone: result.kind === 'hors_ligne' ? 'info' : result.kind === 'trop_de_demandes' ? 'warning' : 'error',
      text: result.message,
    });
  };

  return (
    <AuthScreen>
      <AuthHeader logo title="Bon retour" subtitle="Connectez-vous pour accéder à votre portefeuille." />
      {banner && <Banner tone={banner.tone} text={banner.text} />}
      <TextField
        label="Adresse e-mail"
        icon="alternate-email"
        placeholder="nom@exemple.com"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Mot de passe"
        icon="lock"
        placeholder="••••••••"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secure
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <View style={styles.forgot}>
        <LinkButton label="Mot de passe oublié ?" onPress={() => router.push({ pathname: '/forgot', params: { email } })} />
      </View>
      <Button label={busy ? 'Connexion…' : 'Se connecter'} loading={busy} onPress={submit} />
      <View style={styles.row}>
        <AppText variant="label" color={colors.textSecondary}>
          Vous n’avez pas encore de compte ?
        </AppText>
        <LinkButton label="Créer un compte" onPress={() => router.push('/register')} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignItems: 'flex-end', marginTop: -6, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, marginTop: 12 },
});
