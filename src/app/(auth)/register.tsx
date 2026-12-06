import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import {
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePasswordConfirmation,
} from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { AuthHeader, AuthScreen, Banner, type TextInputRef, LinkButton, TextField } from '@/components/form';
import { Icon } from '@/components/Icon';
import { colors, minTouch } from '@/theme/tokens';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'terms', string | null>>;

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const confirmRef = useRef<TextInputRef>(null);

  const submit = async () => {
    const next: Errors = {
      name: validateFullName(name),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: validatePasswordConfirmation(password, confirm),
      terms: terms ? null : 'Acceptez les conditions pour continuer.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    setBanner(null);
    const result = await signUp({ fullName: name, email, password });
    setBusy(false);
    if (result.ok) router.push({ pathname: '/verify', params: { email } });
    else setBanner(result.message);
  };

  return (
    <AuthScreen back>
      <AuthHeader title="Créer mon compte" subtitle="Commencez à mieux comprendre vos dépenses avec RELIO." />
      {banner && <Banner tone="error" text={banner} />}
      <TextField
        label="Nom complet"
        icon="person"
        placeholder="Aminata Koné"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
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
        placeholder={`${PASSWORD_MIN_LENGTH} caractères minimum`}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <TextField
        ref={confirmRef}
        label="Confirmer le mot de passe"
        icon="lock-reset"
        placeholder="••••••••"
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        secure
        autoComplete="new-password"
        returnKeyType="done"
      />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: terms }}
        onPress={() => setTerms(!terms)}
        style={styles.terms}>
        <Icon name={terms ? 'check-box' : 'check-box-outline-blank'} size={22} color={terms ? colors.primary : colors.textTertiary} />
        <AppText variant="label" color={colors.textStrong} style={styles.termsText}>
          J’accepte les conditions d’utilisation et la politique de confidentialité.
        </AppText>
      </Pressable>
      <View style={styles.termsLink}>
        <LinkButton label="Lire les conditions" onPress={() => router.push('/legal')} />
      </View>
      {errors.terms ? (
        <AppText variant="caption" color={colors.danger} style={styles.termsError}>
          {errors.terms}
        </AppText>
      ) : null}
      <Button label={busy ? 'Création…' : 'Créer mon compte'} loading={busy} onPress={submit} />
      <View style={styles.row}>
        <AppText variant="label" color={colors.textSecondary}>
          Vous avez déjà un compte ?
        </AppText>
        <LinkButton label="Se connecter" onPress={() => router.replace('/login')} />
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  terms: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', minHeight: minTouch, paddingTop: 4 },
  termsText: { flex: 1, lineHeight: 19 },
  termsLink: { marginTop: -10, marginLeft: 31 },
  termsError: { marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, marginTop: 12 },
});
