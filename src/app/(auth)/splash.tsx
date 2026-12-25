import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { SupabaseStatus } from '@/components/SupabaseStatus';
import { colors, fonts } from '@/theme/tokens';

/**
 * Écran de démarrage du prototype, affiché le temps de lire la session.
 * La redirection est faite par la règle d'accès du layout racine.
 */
export default function SplashScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={[styles.circle, styles.circleTop]} />
      <View style={[styles.circle, styles.circleBottom]} />
      <BrandMark size={86} inverted />
      <AppText style={styles.name}>RELIO</AppText>
      <AppText style={styles.tagline}>Gérez mieux votre argent.</AppText>
      <View style={[styles.bottom, { bottom: insets.bottom + 40 }]}>
        {__DEV__ && <SupabaseStatus />}
        <View style={styles.progress}>
          <View style={styles.progressFill} />
        </View>
        <AppText style={styles.by}>by Relais IT</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999 },
  circleTop: { top: -70, right: -60, width: 240, height: 240, backgroundColor: 'rgba(132,144,172,0.07)' },
  circleBottom: { bottom: -90, left: -70, width: 260, height: 260, backgroundColor: 'rgba(255,255,255,0.04)' },
  name: { fontFamily: fonts.extrabold, fontSize: 32, letterSpacing: 1.3, color: colors.textOnPrimary, marginTop: 24 },
  tagline: { fontFamily: fonts.medium, fontSize: 13.5, color: 'rgba(255,255,255,0.75)', marginTop: 8 },
  bottom: { position: 'absolute', left: 24, right: 24, alignItems: 'center', gap: 16 },
  progress: { width: 120, height: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  progressFill: { width: '46%', height: '100%', backgroundColor: colors.accent, borderRadius: 999 },
  by: { fontFamily: fonts.semibold, fontSize: 11.5, color: 'rgba(255,255,255,0.7)', letterSpacing: 0.4 },
});
