import { StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card, Page } from '@/components/page';
import { setHidden, useHiddenAmounts } from '@/state/privacy';
import { colors } from '@/theme/tokens';

export default function AppearanceScreen() {
  const hidden = useHiddenAmounts();
  return (
    <Page title="Apparence">
      <Card>
        <View style={styles.row}>
          <View style={styles.flex}>
            <AppText variant="heading">Masquer les montants</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              L’accueil s’ouvre avec les montants cachés, pratique dans un lieu public. L’œil de la carte « Disponible » les affiche.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Masquer les montants"
            value={hidden}
            onValueChange={setHidden}
            trackColor={{ true: colors.primary, false: colors.disabled }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>
      <Card>
        <AppText variant="heading">Thème</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          RELIO s’affiche en thème clair. Le thème sombre arrivera dans une prochaine version.
        </AppText>
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, gap: 3 },
});
