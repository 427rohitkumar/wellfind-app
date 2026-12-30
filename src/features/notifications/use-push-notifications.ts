import type { AppNotification, NotificationPage } from './api';
import type { LiveNotificationPayload } from './live-notification-banner';
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import * as React from 'react';
import { AppState, Platform } from 'react-native';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { client, unwrap } from '@/lib/api/client';
import { notificationKeys } from './api';
import { registerDevice } from './device';
import { parseNotificationData, resolveNotificationRoute } from './navigation';
import { CHANNEL_ID, configureForegroundDisplay, ensureChannel, getFcmToken, requestPermission } from './push';

configureForegroundDisplay();

const POLL_INTERVAL_MS = 45_000;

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

async function triggerLocalSoundNotification(n: AppNotification) {
  try {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: n.title,
        body: n.body,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: {
          notificationId: String(n.id),
          type: n.type,
          entityType: n.entityType ?? undefined,
          entityId: n.entityId ?? undefined,
          screen: n.screen ?? undefined,
        },
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: null,
    });
  }
  catch {
    // Non-fatal if OS notification permission is denied; in-app banner still displays.
  }
}

function toBannerPayload(n: AppNotification): LiveNotificationPayload {
  return {
    key: `poll-${n.id}-${Date.now()}`,
    notificationId: n.id,
    title: n.title,
    body: n.body,
    type: n.type,
    entityType: n.entityType,
    entityId: n.entityId,
    screen: n.screen,
  };
}

function toFcmBannerPayload(event: Notifications.Notification): LiveNotificationPayload {
  const content = event.request.content;
  const target = parseNotificationData(content.data);
  const dataObj = (content.data ?? {}) as Record<string, unknown>;
  return {
    key: `fcm-${event.request.identifier}-${Date.now()}`,
    ...target,
    title: content.title ?? 'Wellfind Update',
    body: content.body ?? '',
    type: typeof dataObj.type === 'string' ? dataObj.type : 'general',
    entityType: typeof dataObj.entityType === 'string' ? dataObj.entityType : null,
    entityId: typeof dataObj.entityId === 'string' ? dataObj.entityId : null,
    screen: typeof dataObj.screen === 'string' ? dataObj.screen : null,
  };
}

function useNotificationTapHandler(signedIn: boolean) {
  const user = useAuthStore.use.user();
  const router = useRouter();
  const navigationReady = !!useRootNavigationState()?.key;
  const queryClient = useQueryClient();
  const handled = React.useRef<Set<string>>(new Set());

  const handleResponse = React.useCallback((response: Notifications.NotificationResponse) => {
    if (!user || !navigationReady)
      return;
    const id = `${response.notification.request.identifier}:${response.actionIdentifier}`;
    if (handled.current.has(id))
      return;
    handled.current.add(id);

    const target = parseNotificationData(response.notification.request.content.data);
    // Clear cached OS response so minimizing/reopening the app later never replays this tap.
    Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);

    if (!target.notificationId && !target.screen && !target.entityId)
      return;
    if (target.notificationId) {
      client.patch(`/api/notifications/${target.notificationId}/read`)
        .then(() => queryClient.invalidateQueries({ queryKey: notificationKeys.all }))
        .catch(() => undefined);
    }
    router.push(resolveNotificationRoute(target, user) as never);
  }, [user, navigationReady, queryClient, router]);

  React.useEffect(() => {
    if (!signedIn || !user || !navigationReady)
      return;
    const sub = Notifications.addNotificationResponseReceivedListener(handleResponse);
    // On app resume/cold-start, only honor a genuine notification tap once and then clear it.
    Notifications.getLastNotificationResponseAsync?.()
      .then((res) => {
        if (!res)
          return;
        if (res.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
          handleResponse(res);
        }
        else {
          Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);
        }
      })
      .catch(() => undefined);

    return () => sub.remove();
  }, [signedIn, user, navigationReady, handleResponse]);
}

/**
 * Mount once, inside the router and the query provider (root layout). While signed in it:
 *  - registers this device and keeps the token in sync when FCM rotates it,
 *  - shows a Swiggy/Zomato-style live banner + plays system notification sound on new pushes,
 *  - polls gently as a fallback when FCM Admin credentials aren't active on local/emulator,
 *  - opens the right screen when a notification is tapped.
 */
export function usePushNotifications() {
  const status = useAuthStore.use.status();
  const queryClient = useQueryClient();
  const lastSeenIdRef = React.useRef<number | null>(null);
  const shownIdsRef = React.useRef<Set<string>>(new Set());
  const [activeBanner, setActiveBanner] = React.useState<LiveNotificationPayload | null>(null);
  const signedIn = status === 'signIn';

  useNotificationTapHandler(signedIn);

  const dismissBanner = React.useCallback(() => setActiveBanner(null), []);

  const showOnce = React.useCallback((payload: LiveNotificationPayload) => {
    if (payload.notificationId !== undefined && payload.notificationId !== null && payload.notificationId !== '') {
      const idKey = String(payload.notificationId);
      if (shownIdsRef.current.has(idKey))
        return;
      shownIdsRef.current.add(idKey);
      if (shownIdsRef.current.size > 40) {
        const first = shownIdsRef.current.values().next().value;
        if (first !== undefined)
          shownIdsRef.current.delete(first);
      }
    }
    setActiveBanner(payload);
  }, []);

  React.useEffect(() => {
    if (!signedIn) {
      lastSeenIdRef.current = null;
      shownIdsRef.current.clear();
      return;
    }
    registerForPush();
    let cancelled = false;

    const checkLatest = async () => {
      try {
        const res = await client.get('/api/notifications', { params: { page: 1, limit: 1 } });
        if (cancelled)
          return;
        const latest = unwrap<NotificationPage>(res.data).notifications?.[0];
        if (!latest) {
          if (lastSeenIdRef.current === null)
            lastSeenIdRef.current = 0;
          return;
        }
        if (lastSeenIdRef.current === null) {
          lastSeenIdRef.current = latest.id;
          return;
        }
        if (!latest.read && latest.id > lastSeenIdRef.current) {
          lastSeenIdRef.current = latest.id;
          queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          if (AppState.currentState === 'active') {
            showOnce(toBannerPayload(latest));
          }
          else {
            triggerLocalSoundNotification(latest);
          }
        }
      }
      catch {
        // Ignore transient offline/network errors during background poll.
      }
    };

    checkLatest();
    const pollTimer = setInterval(() => {
      if (AppState.currentState === 'active')
        checkLatest();
    }, POLL_INTERVAL_MS);

    const tokenSub = Notifications.addPushTokenListener((t) => {
      if (typeof t.data === 'string' && t.data)
        registerDevice(t.data).catch(() => undefined);
    });
    const receivedSub = Notifications.addNotificationReceivedListener((event) => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      showOnce(toFcmBannerPayload(event));
    });
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        registerForPush();
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        checkLatest();
      }
    });
    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      tokenSub.remove();
      receivedSub.remove();
      appStateSub.remove();
    };
  }, [signedIn, queryClient, showOnce]);

  return { activeBanner: signedIn ? activeBanner : null, dismissBanner };
}
