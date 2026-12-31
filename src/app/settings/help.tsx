import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Card, Page } from '@/components/page';
import { Reveal } from '@/components/Reveal';
import { colors } from '@/theme/tokens';

const SUPPORT_EMAIL = 'contact@relaisit.com';

const FAQ: { q: string; a: string }[] = [
  {
    q: 'RELIO se connecte-t-il à Wave, Orange Money ou à ma banque ?',
    a: 'Non. Vous saisissez vos mouvements vous-même : RELIO n’a accès à aucun de vos comptes. Le solde de chaque compte est calculé à partir de son solde de départ et de vos saisies.',
  },
  {
    q: 'Puis-je saisir sans Internet ?',
    a: 'Oui. Tout est enregistré sur le téléphone et envoyé dès que le réseau revient. La ligne d’état indique ce qui attend encore d’être envoyé.',
  },
  {
    q: 'Que signifie « Disponible » sur l’accueil ?',
    a: 'La somme des soldes de tous vos comptes. Les revenus et dépenses en dessous ne concernent que le mois affiché.',
  },
  {
    q: 'Pourquoi un transfert ne compte-t-il ni en dépense ni en revenu ?',
    a: 'Un transfert déplace de l’argent entre deux de vos comptes (par exemple de Wave vers les espèces) : votre total ne change pas.',
  },
  {
    q: 'Comment fonctionne un budget global ?',
    a: 'Si vous fixez un plafond global, c’est lui qui compte. Sinon, RELIO additionne vos budgets par catégorie.',
  },
  {
    q: 'Un versement sur un objectif retire-t-il de l’argent d’un compte ?',
    a: 'Non, c’est un suivi : vous notez ce que vous mettez de côté. Pour déplacer réellement l’argent, enregistrez aussi un transfert vers votre compte d’épargne.',
  },
  {
    q: 'J’ai oublié mon code PIN.',
    a: 'Sur l’écran de verrouillage, choisissez « Utiliser mon mot de passe » : vous vous reconnectez avec votre e-mail et votre mot de passe, puis vous créez un nouveau code.',
  },
  {
    q: 'Que se passe-t-il si je change de téléphone ?',
    a: 'Connectez-vous avec le même e-mail : vos données reviennent depuis le serveur. Il faudra recréer votre code PIN.',
  },
];

export default function HelpScreen() {
  const [open, setOpen] = useState<number | null>(0);
  const mail = () => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('RELIO — demande d’aide')}`);

  return (
    <Page title="Aide et support">
      <Card style={styles.list}>
        {FAQ.map((f, i) => (
          <View key={f.q} style={[styles.item, i < FAQ.length - 1 && styles.divider]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? null : i)} style={styles.q}>
              <AppText variant="bodyStrong" style={styles.flex}>
                {f.q}
              </AppText>
              <Icon name={open === i ? 'expand-less' : 'expand-more'} color={colors.textTertiary} />
            </Pressable>
            {open === i && (
              <Reveal lead={52}>
                <AppText variant="caption" color={colors.textStrong} style={styles.a}>
                  {f.a}
                </AppText>
              </Reveal>
            )}
          </View>
        ))}
      </Card>
      <Card style={styles.contact}>
        <AppText variant="heading">Une autre question ?</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          L’équipe Relais IT vous répond par e-mail à {SUPPORT_EMAIL}.
        </AppText>
        <Button label="Écrire au support" variant="secondary" onPress={mail} />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 4 },
  item: { paddingVertical: 4 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  q: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  a: { paddingBottom: 12, lineHeight: 19 },
  flex: { flex: 1 },
  contact: { gap: 10 },
});
