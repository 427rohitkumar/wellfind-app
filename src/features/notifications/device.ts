import Env from 'env';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { client, unwrap } from '@/lib/api/client';
import { getItem, removeItem, setItem } from '@/lib/storage';

const KEY = 'push-device';

type StoredDevice = { id: number; token: string };

export const getStoredDevice = () => getItem<StoredDevice>(KEY);

/**
 * Links this install's FCM token to the signed-in user (the server takes the user from the
 * auth token, never from the body). Safe to call again: same token = same row, updated.
 */
export async function registerDevice(fcmToken: string) {
  const { id } = unwrap<{ id: number }>(
    (
      await client.post('/api/notifications/devices/register', {
        fcmToken,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        environment: Env.EXPO_PUBLIC_APP_ENV,
        appVersion: Env.EXPO_PUBLIC_VERSION,
        deviceName: Device.modelName ?? undefined,
      })
    ).data,
  );
  await setItem<StoredDevice>(KEY, { id, token: fcmToken });
  return id;
}

/**
 * Called when the user signs out. The auth store has already cleared its token by then, so the
 * old access token is passed in explicitly. Failures are ignored: the server also drops dead
 * tokens itself and moves a token to whoever signs in next on that phone.
 */
export async function unregisterDevice(accessToken: string) {
  const device = getStoredDevice();
  if (!device)
    return;
  await removeItem(KEY);
  try {
    await client.delete(`/api/notifications/devices/${device.id}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  }
  catch {
    // Offline or already removed.
  }
}
