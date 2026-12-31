import { Image, StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

/**
 * Logo RELIO : un R dont la jambe est un arc brume, sur carré nuit (choisi le 2026-12-31).
 * Images produites par `scripts/logo.js`.
 */
export function BrandMark({ size = 28, inverted = false }: { size?: number; inverted?: boolean }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="RELIO"
      style={[
        styles.box,
        { width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: inverted ? colors.surface : colors.brand },
      ]}>
      <Image
        source={inverted ? require('@/../assets/logo-dark.png') : require('@/../assets/logo-light.png')}
        style={{ width: size, height: size }}
        fadeDuration={0}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
});
