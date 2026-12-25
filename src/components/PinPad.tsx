import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, fonts } from '@/theme/tokens';

type Tone = 'light' | 'dark';

/** Points qui montrent combien de chiffres du code PIN sont saisis. */
export function PinDots({ length, filled, tone = 'light', error = false }: { length: number; filled: number; tone?: Tone; error?: boolean }) {
  const on = error ? colors.danger : tone === 'dark' ? colors.accent : colors.primary;
  const off = tone === 'dark' ? 'rgba(255,255,255,0.22)' : colors.divider;
  return (
    <View style={styles.dots} accessibilityLabel={`${filled} chiffres saisis sur ${length}`}>
      {Array.from({ length }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i < filled ? on : off }]} />
      ))}
    </View>
  );
}

/** Pavé numérique du code PIN. `extra` occupe la case en bas à gauche (biométrie). */
export function PinPad({
  onDigit,
  onDelete,
  tone = 'light',
  extra,
  disabled = false,
}: {
  onDigit: (d: string) => void;
  onDelete: () => void;
  tone?: Tone;
  extra?: { icon: 'fingerprint'; label: string; onPress: () => void };
  disabled?: boolean;
}) {
  const fg = tone === 'dark' ? colors.textOnPrimary : colors.text;
  const bg = tone === 'dark' ? 'rgba(255,255,255,0.08)' : colors.chip;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const key = (d: string) => (
    <Pressable
      key={d}
      accessibilityRole="button"
      accessibilityLabel={d}
      disabled={disabled}
      onPress={() => onDigit(d)}
      style={({ pressed }) => [styles.key, { backgroundColor: pressed ? 'rgba(132,144,172,0.25)' : bg }, disabled && styles.disabled]}>
      <AppText style={[styles.keyText, { color: fg }]}>{d}</AppText>
    </Pressable>
  );
  return (
    <View style={styles.pad}>
      {keys.map(key)}
      {extra ? (
        <Pressable accessibilityRole="button" accessibilityLabel={extra.label} onPress={extra.onPress} style={styles.key}>
          <Icon name={extra.icon} size={30} color={tone === 'dark' ? colors.accent : colors.primary} />
        </Pressable>
      ) : (
        <View style={styles.key} />
      )}
      {key('0')}
      <Pressable accessibilityRole="button" accessibilityLabel="Effacer" disabled={disabled} onPress={onDelete} style={styles.key}>
        <Icon name="backspace" size={24} color={fg} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 14, justifyContent: 'center', marginVertical: 20 },
  dot: { width: 13, height: 13, borderRadius: 7 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, width: '100%', maxWidth: 300, alignSelf: 'center' },
  key: { width: '30%', height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontFamily: fonts.semibold, fontSize: 24 },
  disabled: { opacity: 0.4 },
});
