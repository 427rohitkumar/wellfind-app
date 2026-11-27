import Env from 'env';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/** Must match ANDROID_CHANNEL_ID on the backend (wellfind-api/src/lib/notificationConfig.ts). */
export const CHANNEL_ID = 'wellfind-default';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

/**
 * Foreground behaviour: show the notification as a heads-up banner (and in the tray) even while
 * the app is open. Without this handler Android would drop foreground pushes silently.
 */
export function configureForegroundDisplay() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Android needs the channel to exist before the first notification (and before the Android 13 permission prompt). */
export async function ensureChannel() {
  if (Platform.OS !== 'android')
    return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Wellfind Academic',
    description: 'Enquiries, allocations, payments and account updates',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#0D9488',
  });
}

/** Asks for the notification permission (Android 13+ shows a system prompt) unless it was already decided. */
export async function requestPermission(): Promise<PermissionState> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted)
    return 'granted';
  if (!current.canAskAgain)
    return 'denied';
  const asked = await Notifications.requestPermissionsAsync();
  if (asked.granted)
    return 'granted';
  return asked.canAskAgain ? 'undetermined' : 'denied';
}

/**
 * Real devices always; an Android emulator (needs a "Google Play" system image) only in the development build,
 * so preview/production never register a non-physical device.
 */
function canRequestToken(): boolean {
  if (Device.isDevice)
    return true;
  return Platform.OS === 'android' && Env.EXPO_PUBLIC_APP_ENV === 'development';
}

/** The device native FCM registration token (null on iOS simulators, without Play services, or on failure). */
export async function getFcmToken(): Promise<string | null> {
  if (!canRequestToken())
    return null;
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    return typeof data === 'string' && data.length > 0 ? data : null;
  }
  catch {
    return null;
  }
}
