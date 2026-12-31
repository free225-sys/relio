import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Banner, TextField } from '@/components/form';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { useData } from '@/data/DataProvider';
import { Reveal } from '@/components/Reveal';
import { colors } from '@/theme/tokens';

const CONFIRM_WORD = 'SUPPRIMER';

const FACTS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'person-outline', title: 'Votre compte', text: 'Nom et adresse e-mail, pour vous connecter et vous envoyer les codes. Hostinger achemine ces e-mails.' },
  {
    icon: 'account-balance-wallet',
    title: 'Vos finances',
    text: 'Comptes, transactions, budgets, objectifs et paiements récurrents que vous saisissez. RELIO ne se connecte ni à votre banque ni à vos comptes Mobile Money.',
  },
  { icon: 'cloud-done', title: 'Où elles sont gardées', text: 'Sur votre téléphone et chez Supabase (serveurs en Europe). Les autres utilisateurs ne peuvent pas les lire. Chez Relais IT, seule la personne qui administre le service peut techniquement y accéder.' },
  { icon: 'notifications-none', title: 'Notifications', text: 'Calculées sur votre téléphone ; aucune donnée n’est envoyée à un service de notification.' },
  { icon: 'block', title: 'Jamais', text: 'Pas de publicité, pas de revente de données, pas de code PIN envoyé au serveur.' },
];

export default function PrivacyScreen() {
  const { deleteAccount } = useAuth();
  const { sync } = useData();
  const [step, setStep] = useState<0 | 1>(0);
  const [word, setWord] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const r = await deleteAccount();
    // En cas de succès, la déconnexion ramène à l'écran de connexion.
    if (!r.ok) {
      setBusy(false);
      setError(r.kind === 'hors_ligne' ? 'Connectez-vous à Internet pour supprimer votre compte.' : r.message);
    }
  };

  return (
    <Page title="Confidentialité">
      {FACTS.map((f) => (
        <View key={f.title} style={styles.fact}>
          <Icon name={f.icon} color={colors.primary} />
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{f.title}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {f.text}
            </AppText>
          </View>
        </View>
      ))}

      <Card style={styles.danger}>
        <AppText variant="heading" color={colors.danger}>
          Supprimer mon compte
        </AppText>
        <AppText variant="caption" color={colors.textStrong}>
          Votre compte et toutes vos données (comptes, transactions, budgets, objectifs, paiements récurrents) seront effacés
          définitivement, du serveur et de ce téléphone. Cette action est irréversible. Pensez à exporter vos transactions avant.
        </AppText>
        {step === 0 ? (
          <Button label="Supprimer mon compte" variant="danger" onPress={() => setStep(1)} />
        ) : (
          <Reveal style={styles.confirm}>
            {sync.pending > 0 && <Banner tone="warning" text="Des modifications ne sont pas encore envoyées : elles seront aussi perdues." />}
            <TextField
              label={`Tapez ${CONFIRM_WORD} pour confirmer`}
              icon="delete-forever"
              autoCapitalize="characters"
              autoCorrect={false}
              value={word}
              onChangeText={setWord}
            />
            {error && <Banner tone="error" text={error} />}
            <View style={styles.row}>
              <Button label="Annuler" variant="secondary" style={styles.flex} onPress={() => setStep(0)} />
              <Button label="Supprimer définitivement" variant="danger" style={styles.flex} disabled={word.trim().toUpperCase() !== CONFIRM_WORD} loading={busy} onPress={remove} />
            </View>
          </Reveal>
        )}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  fact: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingHorizontal: 4 },
  flex: { flex: 1, gap: 2 },
  confirm: { gap: 12 },
  danger: { gap: 12, borderColor: 'rgba(179,64,47,0.25)' },
  row: { flexDirection: 'row', gap: 10 },
});
