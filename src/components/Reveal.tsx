import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { RevealContext, type ViewRef } from '@/components/FormScroll';
import type { RevealAlign } from '@/lib/reveal';

/** Durée commune des ouvertures et fermetures dans l'appli. */
export const MOTION_MS = 260;

/**
 * Bloc qui s'ouvre au toucher : il apparaît en glissant et la page défile en douceur
 * pour le mettre au premier plan. À utiliser pour toute partie affichée après un geste.
 */
export function Reveal({
  children,
  align = 'auto',
  lead = 0,
  style,
}: {
  children: ReactNode;
  align?: RevealAlign;
  /** Hauteur à garder visible au-dessus du bloc : le bouton ou le titre qui l'ouvre. */
  lead?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reveal = useContext(RevealContext);
  const block = useRef<ViewRef>(null);
  const shown = useRef(false);
  return (
    <View
      ref={block}
      collapsable={false}
      onLayout={() => {
        if (shown.current) return;
        shown.current = true;
        reveal?.(block, align, lead);
      }}>
      <Animated.View entering={FadeInDown.duration(MOTION_MS)} style={style}>
        {children}
      </Animated.View>
    </View>
  );
}

/** Bloc toujours affiché, ramené à l'écran quand `trigger` change (montant modifié au pavé, par exemple). */
export function KeepInView({ trigger, children }: { trigger: unknown; children: ReactNode }) {
  const reveal = useContext(RevealContext);
  const block = useRef<ViewRef>(null);
  const last = useRef(trigger);
  useEffect(() => {
    if (last.current === trigger) return;
    last.current = trigger;
    reveal?.(block, 'auto', 0);
  }, [trigger, reveal]);
  return (
    <View ref={block} collapsable={false}>
      {children}
    </View>
  );
}

/** Zone de hauteur connue qui s'ouvre et se ferme en glissant (pavé des montants). */
export function Drawer({ open, height, children }: { open: boolean; height: number; children: ReactNode }) {
  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={{
        height: open ? height : 0,
        opacity: open ? 1 : 0,
        overflow: 'hidden',
        transitionProperty: ['height', 'opacity'],
        transitionDuration: MOTION_MS,
        transitionTimingFunction: 'ease-out',
      }}>
      {children}
    </Animated.View>
  );
}
