import Ionicons from '@expo/vector-icons/Ionicons';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BrandLockup } from '@/components/Brand';
import { ToastHost } from '@/components/ui';
import { createQueryClient } from '@/hooks/queryClient';
import { useBootstrapAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useTheme } from '@/theme';

/** Branded splash shown while fonts, persisted settings and the session are restored. */
function Splash() {
  const t = useTheme();
  return (
    <View testID="splash" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.background, gap: t.spacing.xxxl }}>
      <Animated.View entering={ZoomIn.duration(t.motion.slow)}>
        <BrandLockup />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(t.motion.slow)}>
        <ActivityIndicator color={t.colors.primary} accessibilityLabel="Loading" />
      </Animated.View>
    </View>
  );
}

export default function RootLayout() {
  const t = useTheme();
  const [fontsLoaded] = useFonts({ ...Ionicons.font });
  const [queryClient] = useState(createQueryClient);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const hydrated = useSettingsStore((s) => s.hydrated);
  const authStatus = useAuthStore((s) => s.status);
  useBootstrapAuth();

  useEffect(() => {
    const timer = setTimeout(() => setMinimumElapsed(true), t.motion.splash);
    return () => clearTimeout(timer);
  }, [t.motion.splash]);

  const navigationTheme = useMemo(() => {
    const base = t.dark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: t.colors.background, card: t.colors.surface, text: t.colors.text, border: t.colors.border, primary: t.colors.primary } };
  }, [t]);

  const ready = fontsLoaded && hydrated && authStatus !== 'loading' && minimumElapsed;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.colors.surfaceAlt }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider value={navigationTheme}>
            <StatusBar style={t.dark ? 'light' : 'dark'} />
            {/* The app is a single phone-width column, centred on tablets and web. */}
            <View style={{ flex: 1, width: '100%', maxWidth: t.sizes.maxContentWidth, alignSelf: 'center', backgroundColor: t.colors.background, overflow: 'hidden' }}>
              {ready ? (
                <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: t.colors.background } }}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
                  <Stack.Screen name="dev-menu" options={{ presentation: 'modal' }} />
                </Stack>
              ) : (
                <Splash />
              )}
              <ToastHost />
            </View>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
