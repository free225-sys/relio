import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, fonts, spacing } from '@/theme/tokens';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'];

/** Applique une touche du pavé à la saisie (chiffres seuls, 11 au plus, pas de zéro en tête). */
export function applyKey(amount: string, k: string): string {
  if (k === 'del') return amount.slice(0, -1);
  if (k === '000') return amount ? (amount + '000').slice(0, 11) : '';
  return (amount + k).replace(/^0+/, '').slice(0, 11);
}

/** Hauteur du pavé : quatre rangées, la marge et le filet du haut. */
export const KEYPAD_HEIGHT = 4 * 52 + 6 + 1;

/** Pavé numérique des montants en FCFA (pas de décimales). */
export function Keypad({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <View style={styles.pad}>
      {KEYS.map((k) => (
        <Pressable
          key={k}
          accessibilityRole="button"
          accessibilityLabel={k === 'del' ? 'Effacer' : k}
          onPress={() => onChange(applyKey(value, k))}
          style={({ pressed }) => [styles.key, pressed && { backgroundColor: colors.track }]}>
          {k === 'del' ? <Icon name="backspace" size={22} /> : <AppText style={styles.keyText}>{k}</AppText>}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 },
  key: { width: '33.33%', height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  keyText: { fontFamily: fonts.semibold, fontSize: 22, color: colors.text },
});
