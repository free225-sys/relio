import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import { validateEmail } from '@/auth/validation';
import { Button } from '@/components/Button';
import { AuthHeader, AuthScreen, Banner, TextField } from '@/components/form';

export default function ForgotScreen() {
  const { requestPasswordReset } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const invalid = validateEmail(email);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    setBanner(null);
    const result = await requestPasswordReset(email);
    setBusy(false);
    // Réponse identique qu'un compte existe ou non, pour ne rien révéler.
    if (result.ok) router.replace({ pathname: '/forgot/sent', params: { email } });
    else setBanner(result.message);
  };

  return (
    <AuthScreen back>
      <AuthHeader
        title="Mot de passe oublié"
        subtitle="Indiquez votre adresse e-mail pour recevoir un code de réinitialisation."
      />
      {banner && <Banner tone="error" text={banner} />}
      <TextField
        label="Adresse e-mail"
        icon="alternate-email"
        placeholder="nom@exemple.com"
        value={email}
        onChangeText={setEmail}
        error={error}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      <Button label={busy ? 'Envoi…' : 'Continuer'} loading={busy} onPress={submit} />
    </AuthScreen>
  );
}
