import Constants from 'expo-constants';
import * as React from 'react';
import { AppState, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { client } from '@/lib/api/client';
import { getItem, setItem } from '@/lib/storage';

const DISMISSED_VERSION_KEY = 'app_update_dismissed_version';
const CHECK_DEBOUNCE_MS = 10 * 60 * 1000;

export type AppVersionResponse = {
  latestVersion: string;
  minVersion: string;
  playStoreUrl: string;
  message?: string;
};

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('.')
      .slice(0, 3)
      .map(n => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0)
      return diff < 0 ? -1 : 1;
  }
  return 0;
}

function extractPackageName(playStoreUrl: string): string {
  const fromUrl = playStoreUrl.match(/[?&]id=([\w.-]+)/)?.[1];
  if (fromUrl)
    return fromUrl;
  return Constants.expoConfig?.android?.package || 'com.wellfind.academic';
}

export function useAppUpdateCheck() {
  const [updateInfo, setUpdateInfo] = React.useState<{
    kind: 'force' | 'optional';
    latestVersion: string;
    playStoreUrl: string;
    message: string;
  } | null>(null);
  const lastCheckedRef = React.useRef(0);

  const check = React.useCallback(async (force = false) => {
    if (Platform.OS === 'web')
      return;
    const now = Date.now();
    if (!force && now - lastCheckedRef.current < CHECK_DEBOUNCE_MS)
      return;
    lastCheckedRef.current = now;

    try {
      const { data } = await client.get<AppVersionResponse>('/api/app/version');
      const currentVersion = Constants.expoConfig?.version || '1.0.0';
      if (compareSemver(currentVersion, data.minVersion) < 0) {
        setUpdateInfo({
          kind: 'force',
          latestVersion: data.latestVersion,
          playStoreUrl: data.playStoreUrl,
          message: data.message || 'Please update to continue using Wellfind Academic.',
        });
        return;
      }

      if (compareSemver(currentVersion, data.latestVersion) < 0) {
        const dismissed = getItem<string>(DISMISSED_VERSION_KEY);
        if (dismissed === data.latestVersion)
          return;
        setUpdateInfo({
          kind: 'optional',
          latestVersion: data.latestVersion,
          playStoreUrl: data.playStoreUrl,
          message: data.message || 'A new version is available with improvements and bug fixes.',
        });
      }
    }
    catch {
      // Silently ignore offline/transient errors during update check.
    }
  }, []);

  React.useEffect(() => {
    void check(true);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active')
        void check(false);
    });
    return () => {
      sub.remove();
    };
  }, [check]);

  const dismiss = React.useCallback(() => {
    if (!updateInfo || updateInfo.kind === 'force')
      return;
    setItem(DISMISSED_VERSION_KEY, updateInfo.latestVersion);
    setUpdateInfo(null);
  }, [updateInfo]);

  const openStore = React.useCallback(async () => {
    if (!updateInfo)
      return;
    const pkg = extractPackageName(updateInfo.playStoreUrl);
    const marketUrl = `market://details?id=${pkg}`;
    const webUrl = updateInfo.playStoreUrl || `https://play.google.com/store/apps/details?id=${pkg}`;
    try {
      const canOpenMarket = Platform.OS === 'android' ? await Linking.canOpenURL(marketUrl) : false;
      await Linking.openURL(canOpenMarket ? marketUrl : webUrl);
    }
    catch {
      await Linking.openURL(webUrl).catch(() => undefined);
    }
  }, [updateInfo]);

  return { updateInfo, dismiss, openStore };
}

function UpdateArrowIcon() {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#338A84" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 19V5" />
      <Path d="m5 12 7-7 7 7" />
    </Svg>
  );
}

export function AppUpdateModal() {
  const { updateInfo, dismiss, openStore } = useAppUpdateCheck();
  if (!updateInfo)
    return null;

  const isForce = updateInfo.kind === 'force';

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isForce)
          dismiss();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <UpdateArrowIcon />
          </View>
          <Text style={styles.badgeText}>
            {isForce ? 'UPDATE REQUIRED' : `NEW VERSION v${updateInfo.latestVersion}`}
          </Text>
          <Text style={styles.title}>
            {isForce ? 'Time to Update Wellfind!' : 'New Update Available'}
          </Text>
          <Text style={styles.message}>{updateInfo.message}</Text>

          <View style={styles.actions}>
            {!isForce
              ? (
                  <Pressable style={styles.laterBtn} onPress={dismiss}>
                    <Text style={styles.laterText}>Later</Text>
                  </Pressable>
                )
              : null}
            <Pressable
              style={[styles.updateBtn, isForce && { flex: 1 }]}
              onPress={() => void openStore()}
            >
              <Text style={styles.updateText}>
                {isForce ? 'Update on Play Store' : 'Update Now'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    elevation: 8,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(51, 138, 132, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#338A84',
    marginBottom: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  laterBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  updateBtn: {
    flex: 1.5,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#338A84',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  updateText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
