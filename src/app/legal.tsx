import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Banner } from '@/components/form';
import { Card, Page } from '@/components/page';
import { colors } from '@/theme/tokens';

/**
 * Projet de textes, à faire valider par un juriste (loi ivoirienne n° 2013-450, ARTCI)
 * avant la publication sur Google Play — voir « Questions ouvertes » du document de revue.
 */

const TERMS: [string, string][] = [
  ['Objet', 'RELIO est une application de suivi de budget personnel éditée par Relais IT (Abidjan). Elle aide à noter ses dépenses, revenus, budgets et objectifs d’épargne.'],
  ['Compte', 'L’inscription demande une adresse e-mail valide et un mot de passe. Vous êtes responsable de la confidentialité de votre mot de passe et de votre code PIN.'],
  ['Saisie manuelle', 'RELIO ne se connecte à aucune banque ni à aucun service de Mobile Money. Les montants affichés sont calculés à partir de vos seules saisies et peuvent différer de vos soldes réels.'],
  ['Pas de conseil financier', 'Les indicateurs, alertes et conseils de RELIO sont informatifs. Ils ne constituent ni un conseil en investissement ni un conseil financier personnalisé.'],
  ['Disponibilité', 'Relais IT s’efforce d’assurer le fonctionnement du service sans le garantir. La saisie reste possible hors ligne ; l’envoi reprend au retour du réseau.'],
  ['Résiliation', 'Vous pouvez supprimer votre compte à tout moment depuis Profil › Confidentialité. La suppression efface définitivement vos données.'],
  ['Soutien facultatif', 'Vous pouvez soutenir RELIO par un paiement unique, traité par Google Play. Il est volontaire, ne donne accès à aucune fonction supplémentaire et n’ouvre aucun abonnement. Pour toute question sur un paiement : contact@relaisit.com.'],
  ['Contact', 'contact@relaisit.com'],
];

const PRIVACY: [string, string][] = [
  ['Responsable', 'Relais IT, Abidjan (Côte d’Ivoire) — contact@relaisit.com.'],
  ['Données traitées', 'Nom, adresse e-mail, et les données financières que vous saisissez (comptes, transactions, budgets, objectifs, paiements récurrents).'],
  ['Finalité', 'Fournir le service : synchroniser vos données entre vos appareils et calculer vos indicateurs. Aucune publicité, aucune revente, aucun profilage commercial.'],
  ['Hébergement', 'Supabase, région Europe (Paris). Des règles d’accès empêchent un utilisateur de lire ou de modifier les données d’un autre. Chez Relais IT, une seule personne, chargée d’administrer le service, peut techniquement accéder à la base. Le code PIN reste sur le téléphone.'],
  ['E-mails', 'Hostinger achemine les e-mails de RELIO, dont les codes de vérification. Il traite à ce titre votre adresse e-mail et le contenu de ces messages.'],
  ['Durée', 'Tant que le compte existe. À la suppression du compte, toutes les données sont effacées.'],
  ['Vos droits', 'Accès, rectification, export (Profil › Export des données) et suppression (Profil › Confidentialité). Pour toute demande : contact@relaisit.com.'],
];

export default function LegalScreen() {
  const [tab, setTab] = useState<'terms' | 'privacy'>('terms');
  const items = tab === 'terms' ? TERMS : PRIVACY;
  return (
    <Page title={tab === 'terms' ? 'Conditions d’utilisation' : 'Confidentialité'}>
      <View style={styles.chips}>
        <Chip label="Conditions d’utilisation" on={tab === 'terms'} onPress={() => setTab('terms')} />
        <Chip label="Politique de confidentialité" on={tab === 'privacy'} onPress={() => setTab('privacy')} />
      </View>
      <Banner tone="info" text="Version provisoire du 27 décembre 2026, en cours de validation juridique avant la publication." />
      <Card style={styles.card}>
        {items.map(([title, text]) => (
          <View key={title} style={styles.section}>
            <AppText variant="bodyStrong">{title}</AppText>
            <AppText variant="caption" color={colors.textStrong} style={styles.text}>
              {text}
            </AppText>
          </View>
        ))}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { gap: 14 },
  section: { gap: 4 },
  text: { lineHeight: 19 },
});
