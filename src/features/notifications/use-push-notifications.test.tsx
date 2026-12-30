import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import * as React from 'react';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { client } from '@/lib/api/client';
import { registerDevice } from './device';
import { usePushNotifications } from './use-push-notifications';

const mockPush = jest.fn();
let mockLastResponse: any = null;
let mockReceivedCb: ((ev?: any) => void) | null = null;
let mockTokenCb: ((t: { data: string }) => void) | null = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useRootNavigationState: () => ({ key: 'ready' }),
}));
jest.mock('expo-device', () => ({ isDevice: true, modelName: 'Pixel' }));
jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(async () => ({ type: 'android', data: 'fcm-token-xyz' })),
  useLastNotificationResponse: () => mockLastResponse,
  getLastNotificationResponseAsync: jest.fn(async () => mockLastResponse),
  clearLastNotificationResponseAsync: jest.fn(async () => undefined),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addPushTokenListener: (cb: any) => {
    mockTokenCb = cb;
    return { remove: jest.fn() };
  },
  addNotificationReceivedListener: (cb: any) => {
    mockReceivedCb = cb;
    return { remove: jest.fn() };
  },
}));
jest.mock('./device', () => ({ registerDevice: jest.fn(async () => 1) }));
jest.mock('@/lib/api/client', () => ({
  client: { patch: jest.fn(async () => ({})), get: jest.fn() },
  unwrap: (b: any) => b,
}));

function wrapper(qc: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
}

function tap(data: Record<string, string>, id = 'n1') {
  return {
    actionIdentifier: 'default',
    notification: { request: { identifier: id, content: { data } } },
  };
}

async function flush() {
  await new Promise(r => setTimeout(r, 0));
}

describe('usePushNotifications', () => {
  let qc: QueryClient;
  beforeEach(() => {
    qc = new QueryClient();
    mockPush.mockClear();
    (registerDevice as jest.Mock).mockClear();
    (client.patch as jest.Mock).mockClear();
    mockLastResponse = null;
    useAuthStore.setState({ status: 'signIn', user: { id: 1, email: 'a@b.c', role: 'teacher' } as any, token: { access: 't' } });
  });

  it('registers the device when signed in, and again when the token rotates', async () => {
    renderHook(() => usePushNotifications(), { wrapper: wrapper(qc) });
    await flush();
    expect(registerDevice).toHaveBeenCalledWith('fcm-token-xyz');
    mockTokenCb!({ data: 'rotated-token' });
    expect(registerDevice).toHaveBeenCalledWith('rotated-token');
  });

  it('does not register while signed out', async () => {
    useAuthStore.setState({ status: 'signOut', user: null, token: null });
    renderHook(() => usePushNotifications(), { wrapper: wrapper(qc) });
    await flush();
    expect(registerDevice).not.toHaveBeenCalled();
  });

  it('refreshes the unread badge when a notification arrives in the foreground', async () => {
    const spy = jest.spyOn(qc, 'invalidateQueries');
    renderHook(() => usePushNotifications(), { wrapper: wrapper(qc) });
    mockReceivedCb!({
      request: {
        identifier: 'fg-1',
        content: { title: 'Update', body: 'Hello', data: {} },
      },
    } as any);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });

  it('opens the target screen and marks the notification read on tap', async () => {
    mockLastResponse = tap({ screen: '/teacher-student/12', notificationId: '55' });
    renderHook(() => usePushNotifications(), { wrapper: wrapper(qc) });
    await flush();
    expect(mockPush).toHaveBeenCalledWith('/teacher-student/12');
    expect(client.patch).toHaveBeenCalledWith('/api/notifications/55/read');
  });

  it('falls back to the Notification Center for a screen the user may not open', async () => {
    mockLastResponse = tap({ screen: '/admin/teacher-payments' }, 'n2');
    renderHook(() => usePushNotifications(), { wrapper: wrapper(qc) });
    await flush();
    expect(mockPush).toHaveBeenCalledWith('/notifications');
  });

  it('ignores a tap while signed out', async () => {
    useAuthStore.setState({ status: 'signOut', user: null, token: null });
    mockLastResponse = tap({ screen: '/fees' }, 'n3');
    renderHook(() => usePushNotifications(), { wrapper: wrapper(qc) });
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
