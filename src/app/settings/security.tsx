import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { LOCK_DELAY_CHOICES, useAuth } from '@/auth/AuthProvider';
import { PIN_LENGTH, validatePassword, validatePin } from '@/auth/validation';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Banner, TextField } from '@/components/form';
import { Card, Page } from '@/components/page';
import { Reveal } from '@/components/Reveal';
import { colors } from '@/theme/tokens';

type Open = 'password' | 'pin' | null;

export default function SecurityScreen() {
  const auth = useAuth();
  const [open, setOpen] = useState<Open>(null);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    auth.biometricAvailable().then(setBioAvailable);
  }, [auth]);

  const start = (form: Open) => {
    setNotice(null);
    setOpen(form);
  };

  const toggleBio = async (on: boolean) => {
    setNotice(null);
    if (on) {
      if (!(await auth.enableBiometric())) setNotice('La biométrie n’a pas pu être activée.');
    } else await auth.disableBiometric();
  };

  return (
    <Page title="Sécurité">
      {notice && <Banner tone="success" text={notice} />}

      <Card style={styles.card}>
        <AppText variant="heading">Verrouillage automatique</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          Après ce délai en arrière-plan, RELIO demande votre code PIN. Il est toujours demandé au lancement.
        </AppText>
        <View style={styles.chips}>
          {LOCK_DELAY_CHOICES.map((c) => (
            <Chip key={c.ms} label={c.label} on={auth.lockDelayMs === c.ms} onPress={() => auth.setLockDelay(c.ms)} />
          ))}
        </View>
      </Card>

      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <AppText variant="heading">Empreinte ou visage</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {bioAvailable ? 'Déverrouiller sans taper le code PIN.' : 'Aucune empreinte ni visage enregistré sur ce téléphone.'}
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Déverrouillage biométrique"
            value={auth.biometricEnabled}
            disabled={!bioAvailable}
            onValueChange={toggleBio}
            trackColor={{ true: colors.primary, false: colors.disabled }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>

      {open === 'pin' ? (
        <Reveal key="pin" align="top">
          <PinForm
            onDone={() => {
              setOpen(null);
              setNotice('Code PIN modifié.');
            }}
            onCancel={() => setOpen(null)}
          />
        </Reveal>
      ) : open === 'password' ? (
        <Reveal key="password" align="top">
          <PasswordForm
            onDone={() => {
              setOpen(null);
              setNotice('Mot de passe modifié.');
            }}
            onCancel={() => setOpen(null)}
          />
        </Reveal>
      ) : (
        <View style={styles.actions}>
          <Button label="Changer le code PIN" variant="secondary" onPress={() => start('pin')} />
          <Button label="Changer le mot de passe" variant="secondary" onPress={() => start('password')} />
        </View>
      )}
    </Page>
  );
}

function PinForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { unlockWithPin, setPin } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nextError = next.length === PIN_LENGTH ? validatePin(next) : null;
  const ready = current.length === PIN_LENGTH && next.length === PIN_LENGTH && !nextError && confirm === next;

  const save = async () => {
    setBusy(true);
    setError(null);
    const check = await unlockWithPin(current);
    if (!check.ok) {
      setBusy(false);
      setError(check.reason === 'blocked' ? 'Trop d’essais : réessayez dans quelques minutes.' : `Code actuel incorrect (${check.attemptsLeft} essai${check.attemptsLeft > 1 ? 's' : ''} restant${check.attemptsLeft > 1 ? 's' : ''}).`);
      return;
    }
    await setPin(next);
    onDone();
  };

  const pinProps = { keyboardType: 'number-pad' as const, secure: true, maxLength: PIN_LENGTH };
  return (
    <Card style={styles.card}>
      <AppText variant="heading">Nouveau code PIN</AppText>
      <TextField label="Code actuel" icon="pin" value={current} onChangeText={(t) => setCurrent(t.replace(/\D/g, ''))} {...pinProps} />
      <TextField label={`Nouveau code (${PIN_LENGTH} chiffres)`} icon="pin" value={next} onChangeText={(t) => setNext(t.replace(/\D/g, ''))} error={nextError} {...pinProps} />
      <TextField
        label="Confirmer le nouveau code"
        icon="pin"
        value={confirm}
        onChangeText={(t) => setConfirm(t.replace(/\D/g, ''))}
        error={confirm.length === PIN_LENGTH && confirm !== next ? 'Les deux codes ne correspondent pas.' : null}
        {...pinProps}
      />
      {error && <Banner tone="error" text={error} />}
      <View style={styles.row2}>
        <Button label="Annuler" variant="secondary" style={styles.flex} onPress={onCancel} />
        <Button label="Enregistrer" style={styles.flex} disabled={!ready} loading={busy} onPress={save} />
      </View>
    </Card>
  );
}

function PasswordForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nextError = next ? validatePassword(next) : null;
  const ready = !!current && !!next && !nextError && next !== current;

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await changePassword(current, next);
    setBusy(false);
    if (r.ok) onDone();
    else setError(r.kind === 'identifiants' ? 'Mot de passe actuel incorrect.' : r.message);
  };

  return (
    <Card style={styles.card}>
      <AppText variant="heading">Nouveau mot de passe</AppText>
      <TextField label="Mot de passe actuel" icon="lock-outline" secure value={current} onChangeText={setCurrent} autoComplete="current-password" />
      <TextField label="Nouveau mot de passe" icon="password" secure value={next} onChangeText={setNext} autoComplete="new-password" error={nextError} />
      <AppText variant="caption" color={colors.textSecondary}>
        Au moins 8 caractères, avec une lettre et un chiffre. Il faut être connecté à Internet.
      </AppText>
      {error && <Banner tone="error" text={error} />}
      <View style={styles.row2}>
        <Button label="Annuler" variant="secondary" style={styles.flex} onPress={onCancel} />
        <Button label="Enregistrer" style={styles.flex} disabled={!ready} loading={busy} onPress={save} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row2: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1, gap: 2 },
  actions: { gap: 10 },
});
