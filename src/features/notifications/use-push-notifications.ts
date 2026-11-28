import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import * as React from 'react';
import { AppState } from 'react-native';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { client } from '@/lib/api/client';
import { notificationKeys } from './api';
import { registerDevice } from './device';
import { parseNotificationData, resolveNotificationRoute } from './navigation';
import { configureForegroundDisplay, ensureChannel, getFcmToken, requestPermission } from './push';

configureForegroundDisplay();

/** Permission -> FCM token -> register with the backend. Never throws: push is optional, the app works without it. */
export async function registerForPush() {
  try {
    await ensureChannel();
    if (await requestPermission() !== 'granted')
      return;
    const token = await getFcmToken();
    if (token)
      await registerDevice(token);
  }
  catch {
    // Not fatal (offline, Firebase not configured in this build, server environment mismatch).
  }
}

/**
 * Mount once, inside the router and the query provider (root layout). While signed in it:
 *  - registers this device and keeps the token in sync when FCM rotates it,
 *  - refreshes the bell badge / list when a push arrives in the foreground,
 *  - opens the right screen when a notification is tapped (app open, in background or launched from it).
 */
export function usePushNotifications() {
  const status = useAuthStore.use.status();
  const user = useAuthStore.use.user();
  const router = useRouter();
  const navigationReady = !!useRootNavigationState()?.key;
  const queryClient = useQueryClient();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = React.useRef<string | null>(null);
  const signedIn = status === 'signIn';

  React.useEffect(() => {
    if (!signedIn)
      return;
    registerForPush();
    const tokenSub = Notifications.addPushTokenListener((t) => {
      if (typeof t.data === 'string' && t.data)
        registerDevice(t.data).catch(() => undefined);
    });
    const receivedSub = Notifications.addNotificationReceivedListener(() => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    });
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        registerForPush();
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      }
    });
    return () => {
      tokenSub.remove();
      receivedSub.remove();
      appStateSub.remove();
    };
  }, [signedIn, queryClient]);

  React.useEffect(() => {
    if (!lastResponse || !signedIn || !user || !navigationReady)
      return;
    const id = `${lastResponse.notification.request.identifier}:${lastResponse.actionIdentifier}`;
    if (handled.current === id)
      return;
    handled.current = id;
    const target = parseNotificationData(lastResponse.notification.request.content.data);
    if (target.notificationId) {
      client.patch(`/api/notifications/${target.notificationId}/read`)
        .then(() => queryClient.invalidateQueries({ queryKey: notificationKeys.all }))
        .catch(() => undefined);
    }
    router.push(resolveNotificationRoute(target, user) as never);
  }, [lastResponse, signedIn, user, navigationReady, router, queryClient]);
}
