import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/theme/tokens';

/**
 * Marque RELIO « R + mouvement » : un R blanc sur carré nuit, avec un quart de
 * cercle brume en bas à droite (palette du 2026-12-07).
 */
export function BrandMark({ size = 28, inverted = false }: { size?: number; inverted?: boolean }) {
  const corner = Math.round(size * 0.36);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="RELIO"
      style={[
        styles.box,
        { width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: inverted ? colors.surface : colors.brand },
      ]}>
      <Text style={[styles.letter, { fontSize: Math.round(size * 0.57), color: inverted ? colors.brand : colors.textOnPrimary }]}>R</Text>
      <View style={[styles.corner, { width: corner, height: corner, borderTopLeftRadius: corner }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letter: { fontFamily: fonts.extrabold, letterSpacing: -1, zIndex: 1 },
  corner: { position: 'absolute', right: 0, bottom: 0, backgroundColor: colors.accent },
});
