import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { LinkButton } from '@/components/form';
import { Icon } from '@/components/Icon';
import { colors, fonts } from '@/theme/tokens';

export default function ForgotSentScreen() {
  const insets = useSafeAreaInsets();
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 28 }]}>
      <View style={styles.center}>
        <View style={styles.badge}>
          <Icon name="mark-email-read" size={38} color={colors.primary} />
        </View>
        <AppText accessibilityRole="header" style={styles.title}>
          Vérifiez vos e-mails
        </AppText>
        <AppText color={colors.textSecondary} style={styles.text}>
          Si un compte existe pour {email || 'cette adresse'}, vous allez recevoir un code de réinitialisation. Pensez à
          regarder dans les indésirables.
        </AppText>
      </View>
      <Button label="J’ai reçu le code" onPress={() => router.replace({ pathname: '/reset-password', params: { email } })} />
      <View style={styles.link}>
        <LinkButton label="Retour à la connexion" color={colors.textSecondary} onPress={() => router.replace('/login')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 78, height: 78, borderRadius: 28, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.6, color: colors.text, marginTop: 22 },
  text: { fontSize: 13.5, lineHeight: 21, textAlign: 'center', marginTop: 10, maxWidth: 300 },
  link: { alignItems: 'center', marginTop: 6 },
});
