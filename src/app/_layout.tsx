import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, type NativeStackNavigationOptions } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

/** Grande feuille de saisie, ouverte depuis le bas. */
const sheet: NativeStackNavigationOptions = { presentation: 'formSheet', sheetAllowedDetents: [0.92], sheetCornerRadius: 24 };

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />

        {/* Feuilles de saisie */}
        <Stack.Screen name="add/index" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.45], sheetCornerRadius: 24 }} />
        <Stack.Screen name="add/expense" options={sheet} />
        <Stack.Screen name="add/income" options={sheet} />
        <Stack.Screen name="add/transfer" options={sheet} />
        <Stack.Screen name="transactions/filters" options={sheet} />
        <Stack.Screen name="budgets/edit" options={sheet} />
        <Stack.Screen name="goals/new" options={sheet} />
        <Stack.Screen name="recurring/new" options={sheet} />
      </Stack>
    </SafeAreaProvider>
  );
}
