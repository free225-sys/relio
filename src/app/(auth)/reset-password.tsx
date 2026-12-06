import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import {
  OTP_LENGTH,
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validateOtp,
  validatePassword,
  validatePasswordConfirmation,
} from '@/auth/validation';
import { Button } from '@/components/Button';
import { AuthHeader, AuthScreen, Banner, type TextInputRef, CodeInput, TextField } from '@/components/form';

type Errors = Partial<Record<'email' | 'code' | 'password' | 'confirm', string | null>>;

export default function ResetPasswordScreen() {
  const { resetPassword } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmRef = useRef<TextInputRef>(null);

  const submit = async () => {
    const next: Errors = {
      email: validateEmail(email),
      code: validateOtp(code),
      password: validatePassword(password),
      confirm: validatePasswordConfirmation(password, confirm),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    setBanner(null);
    const result = await resetPassword(email, code, password);
    setBusy(false);
    if (!result.ok) setBanner(result.message);
    // Succès : connecté avec le nouveau mot de passe ; la règle d'accès mène au code PIN.
  };

  return (
    <AuthScreen back>
      <AuthHeader title="Nouveau mot de passe" subtitle={`Saisissez le code à ${OTP_LENGTH} chiffres reçu par e-mail, puis votre nouveau mot de passe.`} />
      {banner && <Banner tone="error" text={banner} />}
      {!params.email && (
        <TextField
          label="Adresse e-mail"
          icon="alternate-email"
          placeholder="nom@exemple.com"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      )}
      <CodeInput length={OTP_LENGTH} value={code} onChange={setCode} error={errors.code} />
      <TextField
        label="Nouveau mot de passe"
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
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label={busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'} loading={busy} onPress={submit} />
      <Button label="Annuler" variant="ghost" onPress={() => router.replace('/login')} style={{ marginTop: 8 }} />
    </AuthScreen>
  );
}
