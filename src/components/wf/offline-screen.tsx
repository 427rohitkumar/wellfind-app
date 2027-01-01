import * as React from 'react';
import { ActivityIndicator, NativeModules, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type NetInfoLike = {
  addEventListener: (listener: (state: { isConnected: boolean | null; isInternetReachable: boolean | null }) => void) => () => void;
  fetch: () => Promise<{ isConnected: boolean | null; isInternetReachable: boolean | null }>;
};

function getNetInfo(): NetInfoLike | null {
  if (!NativeModules.RNCNetInfo)
    return null;
  try {
    const mod = require('@react-native-community/netinfo');
    return (mod?.default ?? mod) as NetInfoLike;
  }
  catch {
    return null;
  }
}

function SleepyBookIllustration() {
  return (
    <View style={styles.illustrationCircle}>
      <Svg width={92} height={92} viewBox="0 0 96 96" fill="none">
        {/* Soft desk base */}
        <Rect x="16" y="70" width="64" height="6" rx="3" fill="rgba(51,138,132,0.22)" />
        {/* Closed book body */}
        <Rect x="22" y="34" width="52" height="36" rx="8" fill="#338A84" />
        <Rect x="22" y="34" width="12" height="36" rx="5" fill="#0F766E" />
        {/* Bookmark */}
        <Path d="M60 34v18l4-3 4 3V34" fill="#F59E0B" />
        {/* Sleepy closed eyes */}
        <Path d="M41 51c2 3 6 3 8 0" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M55 51c2 3 6 3 8 0" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
        {/* Tiny smile */}
        <Path d="M49 58c1.5 1.5 4.5 1.5 6 0" stroke="#CCFBF1" strokeWidth={2.2} strokeLinecap="round" />
        {/* Floating Zzz */}
        <Path d="M66 20h8l-8 8h8" stroke="#338A84" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M77 12h6l-6 6h6" stroke="#338A84" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
        {/* Disconnected Wi-Fi badge */}
        <Circle cx="24" cy="28" r="10" fill="#FEF3C7" stroke="#F59E0B" strokeWidth={2} />
        <Path d="M20 24l8 8M28 24l-8 8" stroke="#B45309" strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/**
 * Full-screen study-themed offline overlay.
 * Auto-dismisses the instant internet connectivity is restored.
 */
export function OfflineScreen() {
  const [isOffline, setIsOffline] = React.useState(false);
  const [checking, setChecking] = React.useState(false);

  const applyState = React.useCallback((state: { isConnected: boolean | null; isInternetReachable: boolean | null }) => {
    const disconnected = state.isConnected === false || state.isInternetReachable === false;
    setIsOffline(disconnected);
  }, []);

  React.useEffect(() => {
    const netInfo = getNetInfo();
    if (!netInfo)
      return undefined;
    const unsubscribe = netInfo.addEventListener(applyState);
    void netInfo.fetch().then(applyState).catch(() => undefined);
    return () => {
      unsubscribe();
    };
  }, [applyState]);

  const handleRetry = async () => {
    const netInfo = getNetInfo();
    if (!netInfo) {
      setIsOffline(false);
      return;
    }
    setChecking(true);
    try {
      const state = await netInfo.fetch();
      applyState(state);
    }
    catch {
      // keep overlay visible if check fails
    }
    finally {
      setTimeout(() => setChecking(false), 350);
    }
  };

  if (!isOffline)
    return null;

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <View style={styles.card}>
        <SleepyBookIllustration />
        <Text style={styles.eyebrow}>NO INTERNET CONNECTION</Text>
        <Text style={styles.title}>Oops! Internet bunked class today.</Text>
        <Text style={styles.subtitle}>
          Check your Wi-Fi or mobile data and we&apos;ll get you back to studying in no time.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.88 }]}
          disabled={checking}
          onPress={() => void handleRetry()}
          accessibilityRole="button"
          accessibilityLabel="Try Again"
        >
          {checking
            ? <ActivityIndicator size="small" color="#FFFFFF" />
            : <Text style={styles.retryText}>Try Again</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  illustrationCircle: {
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: 'rgba(51, 138, 132, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#338A84',
    marginBottom: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  retryBtn: {
    minWidth: 168,
    height: 46,
    borderRadius: 999,
    backgroundColor: '#338A84',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
});
