import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { LinkButton } from '@/components/form';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { MOTION_MS } from '@/components/Reveal';
import { colors, fonts, radius } from '@/theme/tokens';

const SLIDES: { title: string; body: string; icon: IconName; art: string }[] = [
  {
    title: 'Bienvenue sur RELIO',
    body: 'Suivez vos dépenses, maîtrisez votre budget et comprenez mieux votre argent.',
    icon: 'account-balance-wallet',
    art: '#ECEEF3',
  },
  {
    title: 'Comprenez où va votre argent',
    body: 'Visualisez vos dépenses et identifiez facilement vos principales catégories.',
    icon: 'donut-small',
    art: '#E9EBF0',
  },
  {
    title: 'Prenez le contrôle de votre budget',
    body: 'Définissez vos limites et suivez vos objectifs simplement.',
    icon: 'flag',
    art: '#EEEEEB',
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useAuth();
  const [step, setStep] = useState(0);
  const slide = SLIDES[step] ?? SLIDES[0]!;
  const last = step === SLIDES.length - 1;

  const leave = async (to: '/register' | '/login') => {
    await completeOnboarding();
    router.replace(to);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.dots} accessibilityLabel={`Étape ${step + 1} sur ${SLIDES.length}`}>
        {SLIDES.map((_, i) => (
          <Animated.View key={i} style={[styles.dot, { transitionProperty: 'backgroundColor', transitionDuration: MOTION_MS }, { backgroundColor: i === step ? colors.primary : colors.divider }]} />
        ))}
      </View>
      <Animated.View key={step} entering={step ? FadeInRight.duration(MOTION_MS) : undefined} style={styles.body}>
        <View style={[styles.art, { backgroundColor: slide.art }]}>
          <Icon name={slide.icon} size={64} color={colors.primary} />
        </View>
        <View>
          <AppText accessibilityRole="header" style={styles.title}>
            {slide.title}
          </AppText>
          <AppText color={colors.textSecondary} style={styles.text}>
            {slide.body}
          </AppText>
        </View>
      </Animated.View>
      <Button label={last ? 'Commencer' : 'Suivant'} onPress={() => (last ? leave('/register') : setStep(step + 1))} />
      <View style={styles.center}>
        <LinkButton label="J’ai déjà un compte" color={colors.textSecondary} onPress={() => leave('/login')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 24 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 34 },
  dot: { height: 4, flex: 1, borderRadius: 999 },
  body: { flex: 1, justifyContent: 'center', gap: 30 },
  art: { height: 200, borderRadius: radius.xl + 2, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 27, letterSpacing: -0.9, lineHeight: 31, color: colors.text },
  text: { fontSize: 14, lineHeight: 22, marginTop: 12 },
  center: { alignItems: 'center', marginTop: 6 },
});
