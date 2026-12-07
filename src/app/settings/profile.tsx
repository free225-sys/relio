import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { validateFullName } from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner, TextField } from '@/components/form';
import { Card, Page } from '@/components/page';
import { colors } from '@/theme/tokens';

export default function ProfileSettingsScreen() {
  const { fullName, email, updateFullName } = useAuth();
  const [nameInput, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = nameInput ?? fullName ?? '';
  const invalid = nameInput !== null ? validateFullName(name) : null;

  const save = async () => {
    if (validateFullName(name)) return;
    setBusy(true);
    setError(null);
    const r = await updateFullName(name);
    setBusy(false);
    if (r.ok) router.back();
    else setError(r.message);
  };

  return (
    <Page title="Informations personnelles">
      <TextField label="Nom et prénom" icon="person-outline" value={name} onChangeText={setName} autoComplete="name" error={invalid} maxLength={80} />
      <TextField label="Adresse e-mail" icon="mail-outline" value={email ?? ''} editable={false} />
      <Card>
        <AppText variant="caption" color={colors.textSecondary}>
          L’adresse e-mail sert à vous connecter et ne peut pas être changée dans cette version. Le numéro de téléphone arrivera avec la connexion par SMS.
        </AppText>
      </Card>
      {error && <Banner tone="error" text={error} />}
      <Button label="Enregistrer" disabled={!!validateFullName(name) || name.trim() === (fullName ?? '')} loading={busy} onPress={save} style={styles.save} />
    </Page>
  );
}

const styles = StyleSheet.create({ save: { marginTop: 4 } });
