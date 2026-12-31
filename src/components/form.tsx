import { router } from 'expo-router';
import { forwardRef, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BrandMark } from '@/components/BrandMark';
import { FormScroll } from '@/components/FormScroll';
import { Icon, type IconName } from '@/components/Icon';
import { Reveal } from '@/components/Reveal';
import { colors, fonts, minTouch, radius, spacing } from '@/theme/tokens';

/** Référence vers un champ de saisie (pour lui donner le focus). */
export type TextInputRef = ComponentRef<typeof TextInput>;

/** Écran blanc des parcours d'accès : marges, zone sûre, clavier. */
export function AuthScreen({ children, back = false, footer = true }: { children: ReactNode; back?: boolean; footer?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <FormScroll
      style={styles.authScreen}
      contentContainerStyle={[styles.authContent, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 28 }]}>
      {back && <BackButton />}
      {children}
      {footer && (
        <>
          <View style={styles.flex} />
          <AppText variant="caption" color={colors.textSecondary} style={styles.footer}>
            <AppText variant="caption" color={colors.textStrong} style={styles.footerBrand}>
              RELIO
            </AppText>{' '}
            · Une application Relais IT
          </AppText>
        </>
      )}
    </FormScroll>
  );
}

export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Retour"
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/login')))}
      style={({ pressed }) => [styles.back, pressed && { backgroundColor: colors.chip }]}>
      <Icon name="arrow-back" />
    </Pressable>
  );
}

export function AuthHeader({ title, subtitle, logo = false }: { title: string; subtitle?: string; logo?: boolean }) {
  return (
    <View style={styles.header}>
      {logo && <BrandMark size={54} />}
      <AppText accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {subtitle && (
        <AppText color={colors.textSecondary} style={styles.subtitle}>
          {subtitle}
        </AppText>
      )}
    </View>
  );
}

type BannerTone = 'error' | 'info' | 'warning' | 'success';
const BANNER: Record<BannerTone, { icon: IconName; color: string; bg: string }> = {
  error: { icon: 'error', color: colors.danger, bg: colors.dangerTint },
  info: { icon: 'info', color: colors.info, bg: colors.infoTint },
  warning: { icon: 'lock-clock', color: colors.warningText, bg: colors.warningTint },
  success: { icon: 'check-circle', color: colors.positive, bg: colors.positiveTint },
};

export function Banner({ tone, text }: { tone: BannerTone; text: string }) {
  const b = BANNER[tone];
  return (
    <Reveal key={tone}>
      <View style={[styles.banner, { backgroundColor: b.bg }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Icon name={b.icon} size={18} color={b.color} />
        <AppText variant="label" color={b.color} style={styles.bannerText}>
          {text}
        </AppText>
      </View>
    </Reveal>
  );
}

export type TextFieldProps = TextInputProps & {
  label: string;
  icon: IconName;
  error?: string | null;
  secure?: boolean;
};

export const TextField = forwardRef<TextInputRef, TextFieldProps>(function TextField(
  { label, icon, error, secure = false, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.borderStrong;
  return (
    <View style={styles.field}>
      <AppText variant="label" color={colors.textStrong}>
        {label}
      </AppText>
      <View style={[styles.inputRow, { borderColor }, focused && !error && styles.inputFocused]}>
        <Icon name={icon} size={19} color={colors.textTertiary} />
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
          {...rest}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'}
            hitSlop={10}
            onPress={() => setHidden((h) => !h)}>
            <Icon name={hidden ? 'visibility' : 'visibility-off'} size={19} color={colors.textTertiary} />
          </Pressable>
        )}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

/** Saisie d'un code à chiffres, affiché en cases. Un seul champ caché reçoit le clavier. */
export function CodeInput({
  length,
  value,
  onChange,
  error,
  label = 'Code reçu par e-mail',
}: {
  length: number;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  label?: string;
}) {
  const input = useRef<TextInputRef>(null);

  // Android n'ouvre pas le clavier si le champ prend la main pendant l'arrivée de l'écran.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 500);
    return () => clearTimeout(timer);
  }, []);

  // Clavier refermé avec « retour » : le champ garde la main, il faut la lui redonner pour rouvrir le clavier.
  const open = () => {
    if (!input.current?.isFocused()) return input.current?.focus();
    input.current.blur();
    setTimeout(() => input.current?.focus(), 50);
  };

  return (
    <View style={styles.field}>
      <AppText variant="label" color={colors.textStrong}>
        {label}
      </AppText>
      <View>
        <Pressable accessibilityRole="none" onPress={open} style={styles.codeRow}>
          {Array.from({ length }, (_, i) => (
            <View
              key={i}
              style={[
                styles.codeBox,
                { borderColor: error ? colors.danger : i === value.length ? colors.primary : colors.borderStrong },
              ]}>
              <AppText style={styles.codeDigit}>{value[i] ?? ''}</AppText>
            </View>
          ))}
        </Pressable>
        <TextInput
          ref={input}
          value={value}
          onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={length}
          accessibilityLabel={label}
          pointerEvents="none"
          caretHidden
          style={styles.hiddenInput}
        />
      </View>
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export function LinkButton({ label, onPress, color = colors.primary }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.link}>
      <AppText variant="label" color={color} style={{ fontFamily: fonts.bold }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  authScreen: { flex: 1, backgroundColor: colors.surface },
  authContent: { flexGrow: 1, paddingHorizontal: spacing.xxl },
  back: {
    width: minTouch,
    height: minTouch,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  header: { gap: spacing.sm, marginBottom: spacing.xxl },
  title: { fontFamily: fonts.extrabold, fontSize: 26, letterSpacing: -0.8, color: colors.text, marginTop: spacing.sm },
  subtitle: { fontSize: 13.5, lineHeight: 21 },
  banner: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', borderRadius: radius.md, padding: 12, marginBottom: spacing.lg },
  bannerText: { flex: 1, lineHeight: 18 },
  field: { gap: 6, marginBottom: 14 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  inputFocused: { backgroundColor: '#FAFBFA' },
  input: { flex: 1, minHeight: 48, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  codeRow: { flexDirection: 'row', gap: 8 },
  codeBox: { flex: 1, height: 54, borderWidth: 1.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  codeDigit: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  // Superposé aux cases : le défilement garde ainsi les cases au-dessus du clavier.
  hiddenInput: { position: 'absolute', top: 0, left: 0, right: 0, height: 54, opacity: 0 },
  link: { minHeight: minTouch, justifyContent: 'center' },
  footer: { textAlign: 'center', marginTop: spacing.xxl },
  footerBrand: { fontFamily: fonts.extrabold, letterSpacing: 0.4 },
});
