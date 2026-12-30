import type { ReactNode } from 'react';
import type { ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

/** Espace gardé entre le champ et le clavier : bordure du champ et message d'erreur compris. */
const FIELD_GAP = 48;

/**
 * Défilement de tout écran qui contient un champ de saisie : le champ actif reste
 * au-dessus du clavier. Sur Android bord à bord, la fenêtre ne se réduit plus à
 * l'ouverture du clavier : un ScrollView simple laisserait le champ caché.
 */
export function FormScroll({ children, ...rest }: ScrollViewProps & { children: ReactNode }) {
  return (
    <KeyboardAwareScrollView bottomOffset={FIELD_GAP} keyboardShouldPersistTaps="handled" {...rest}>
      {children}
    </KeyboardAwareScrollView>
  );
}
