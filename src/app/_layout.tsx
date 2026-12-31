import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, router, usePathname, type Href, type NativeStackNavigationOptions } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { resolveRedirect } from '@/auth/gate';
import { DataProvider } from '@/data/DataProvider';
import { CrashScreen, DataErrorBanner } from '@/components/StatusLayers';
import { NotificationRunner } from '@/notifications/NotificationRunner';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

/** Filet de sécurité d'Expo Router : un écran qui plante affiche un écran de secours. */
export function ErrorBoundary(props: { error: Error; retry: () => Promise<void> }) {
  return (
    <SafeAreaProvider>
      <CrashScreen {...props} />
    </SafeAreaProvider>
  );
}

/** Grande feuille de saisie, ouverte depuis le bas. */
const sheet: NativeStackNavigationOptions = {
  presentation: 'formSheet',
  sheetAllowedDetents: [0.92],
  sheetCornerRadius: 24,
};

/** Redirige selon la session : accès, création du PIN, verrouillage ou appli. */
function AccessGate() {
  const auth = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    const target = resolveRedirect(
      {
        ready: auth.ready,
        signedIn: !!auth.session,
        onboarded: auth.onboarded,
        hasPin: auth.hasPin,
        locked: auth.locked,
        recovering: auth.recovering,
      },
      pathname,
    );
    if (target && target !== pathname) router.replace(target as Href);
  }, [auth.ready, auth.session, auth.onboarded, auth.hasPin, auth.locked, auth.recovering, pathname]);

  return null;
}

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
      <KeyboardProvider>
        <AuthProvider>
          <DataProvider>
            <StatusBar style="dark" />
            <AccessGate />
            <NotificationRunner />
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: colors.background },
              }}>
              <Stack.Screen name="index" options={{ animation: 'none' }} />
              <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
              <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />

              {/* Feuilles de saisie */}
              <Stack.Screen
                name="add/index"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.45],
                  sheetCornerRadius: 24,
                }}
              />
              <Stack.Screen name="add/expense" options={sheet} />
              <Stack.Screen name="add/income" options={sheet} />
              <Stack.Screen name="add/transfer" options={sheet} />
              <Stack.Screen name="transactions/filters" options={sheet} />
              <Stack.Screen name="budgets/edit" options={sheet} />
              <Stack.Screen name="goals/new" options={sheet} />
              <Stack.Screen name="recurring/new" options={sheet} />
            </Stack>
            <DataErrorBanner />
          </DataProvider>
        </AuthProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
