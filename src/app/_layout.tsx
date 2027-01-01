import type { ViewProps } from 'react-native';

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
} from '@expo-google-fonts/inter';
import { ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as React from 'react';
import { Platform, StatusBar as RNStatusBar, StyleSheet } from 'react-native';
import FlashMessage from 'react-native-flash-message';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useThemeConfig } from '@/components/ui/use-theme-config';
import { AppUpdateModal } from '@/components/wf/app-update-modal';
import { OfflineScreen } from '@/components/wf/offline-screen';
import { hydrateAuth } from '@/features/auth/use-auth-store';
import { LiveNotificationBanner } from '@/features/notifications/live-notification-banner';
import { usePushNotifications } from '@/features/notifications/use-push-notifications';

import { SplashScreenView } from '@/features/splash';
import { APIProvider } from '@/lib/api';
// Import  global CSS file
import '../global.css';

// Web runtime: ensure Inter font is loaded and applied across all web elements
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  if (!document.getElementById('inter-font-link')) {
    const link = document.createElement('link');
    link.id = 'inter-font-link';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap';
    document.head.appendChild(link);
  }
  if (!document.getElementById('inter-font-override')) {
    const style = document.createElement('style');
    style.id = 'inter-font-override';
    style.textContent = `
      * {
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
      }
      html, body, #root, [dir="auto"], [dir="ltr"], [dir="rtl"], div, span, p, a, button, input, textarea, select {
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
      }
    `;
    document.head.appendChild(style);
  }
}

export { ErrorBoundary } from 'expo-router';

// eslint-disable-next-line react-refresh/only-export-components
export const unstable_settings = {
  initialRouteName: '(app)',
};

hydrateAuth();
// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();
// Set the animation options. This is optional.
SplashScreen.setOptions({
  duration: 500,
  fade: true,
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'Inter': Inter_400Regular,
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
    'Inter-ExtraBold': Inter_800ExtraBold,
    'Inter-Black': Inter_900Black,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });

  const [isAppSplashComplete, setIsAppSplashComplete] = React.useState(false);
  const hasHiddenSplash = React.useRef(false);
  // Fonts finished (loaded or failed): never keep the native splash up because of a font problem.
  const fontsSettled = fontsLoaded || !!fontError;

  const hideSplash = React.useCallback(() => {
    if (hasHiddenSplash.current) {
      return;
    }
    hasHiddenSplash.current = true;
    SplashScreen.hide();
  }, []);

  const onLayoutRootView = React.useCallback(() => {
    if (!fontsSettled && Platform.OS !== 'web') {
      return;
    }
    hideSplash();
  }, [fontsSettled, hideSplash]);

  React.useEffect(() => {
    if (fontError) {
      console.warn('[fonts] failed to load, using system font:', fontError.message);
    }
  }, [fontError]);

  // Safety net: the native splash must always go away.
  React.useEffect(() => {
    const timer = setTimeout(hideSplash, 4000);
    return () => clearTimeout(timer);
  }, [hideSplash]);

  // Safety net: ensure the JS splash overlay always dismisses after at most 2.5s
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setIsAppSplashComplete(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Providers onLayout={onLayoutRootView}>
      <Stack>
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
        <Stack.Screen name="parent" options={{ headerShown: false }} />
        <Stack.Screen name="join-role/teacher" options={{ headerShown: false }} />
        <Stack.Screen name="join-role/student" options={{ headerShown: false }} />
        <Stack.Screen name="parent-teacher/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="teacher-student/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="entry-tests" options={{ headerShown: false }} />
        <Stack.Screen name="entry-test/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="delete-account" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="splash" options={{ headerShown: false }} />
        <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      </Stack>
      <PushNotifications />
      <AppUpdateModal />
      <OfflineScreen />
      {!isAppSplashComplete && (
        <SplashScreenView
          isOverlay
          duration={2000}
          onFinish={() => setIsAppSplashComplete(true)}
        />
      )}
    </Providers>
  );
}

/** Registers the device, displays the live branded banner, and handles notification taps. */
function PushNotifications() {
  const { activeBanner, dismissBanner } = usePushNotifications();
  return <LiveNotificationBanner notification={activeBanner} onDismiss={dismissBanner} />;
}

function Providers({
  children,
  onLayout,
}: {
  children: React.ReactNode;
  onLayout: ViewProps['onLayout'];
}) {
  const theme = useThemeConfig();
  return (
    <GestureHandlerRootView
      onLayout={onLayout}
      style={styles.container}
      // eslint-disable-next-line better-tailwindcss/no-unknown-classes
      className={theme.dark ? `dark` : undefined}
    >
      <KeyboardProvider>
        <ThemeProvider value={theme}>
          <APIProvider>
            {children}
            <FlashMessage
              position="top"
              floating
              statusBarHeight={Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 36) : 44}
              style={styles.flashToast}
            />
          </APIProvider>
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flashToast: {
    borderRadius: 12,
    marginHorizontal: 14,
    marginTop: 4,
    paddingVertical: 10,
  },
});
