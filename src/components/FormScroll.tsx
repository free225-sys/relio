import { createContext, useMemo, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView, ScrollViewProps, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardController, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { scrollTarget, type RevealAlign } from '@/lib/reveal';

/** Espace gardé entre le champ et le clavier : bordure du champ et message d'erreur compris. */
const FIELD_GAP = 48;

export type ViewRef = ComponentRef<typeof View>;
type RevealFn = (block: RefObject<ViewRef | null>, align: RevealAlign, lead: number) => void;
/** Permet à un bloc (voir `Reveal`) de se faire amener au premier plan par la page qui le contient. */
export const RevealContext = createContext<RevealFn | null>(null);

/**
 * Défilement de tout écran qui contient un champ de saisie : le champ actif reste
 * au-dessus du clavier. Sur Android bord à bord, la fenêtre ne se réduit plus à
 * l'ouverture du clavier : un ScrollView simple laisserait le champ caché.
 */
export function FormScroll({ children, onScroll, ...rest }: ScrollViewProps & { children: ReactNode }) {
  const scroll = useRef<(KeyboardAwareScrollViewRef & ScrollView) | null>(null);
  const offset = useRef(0);
  // Rien ne bouge tout seul à l'ouverture d'un écran : on attend un premier geste.
  const touched = useRef(false);

  const reveal = useMemo<RevealFn>(
    () => (block, align, lead) => {
      const page = scroll.current?.getNativeScrollRef?.() as unknown as ViewRef | null | undefined;
      if (!touched.current || !page || !block.current) return;
      const keyboard = KeyboardController.isVisible() ? KeyboardController.state().height : 0;
      page.measureInWindow((_x, pageTop, _w, pageHeight) => {
        block.current?.measureInWindow((_bx, blockTop, _bw, blockHeight) => {
          const y = scrollTarget({ offset: offset.current, top: blockTop - pageTop, height: blockHeight, viewport: pageHeight - keyboard, align, lead });
          if (y !== null) scroll.current?.scrollTo({ y, animated: true });
        });
      });
    },
    [],
  );

  return (
    <RevealContext.Provider value={reveal}>
      <KeyboardAwareScrollView
        ref={scroll as RefObject<KeyboardAwareScrollViewRef | null>}
        bottomOffset={FIELD_GAP}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          offset.current = e.nativeEvent.contentOffset.y;
          onScroll?.(e);
        }}
        onTouchStart={() => {
          touched.current = true;
        }}
        {...rest}>
        {children}
      </KeyboardAwareScrollView>
    </RevealContext.Provider>
  );
}
