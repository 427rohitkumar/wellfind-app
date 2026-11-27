import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as React from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { client } from '@/lib/api/client';
import { NotificationCenterScreen, timeAgo } from './notification-center-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/lib/api/client', () => ({
  client: { get: jest.fn(), patch: jest.fn(async () => ({ data: {} })), delete: jest.fn(async () => ({ data: {} })) },
  unwrap: (b: any) => (b && 'data' in b ? b.data : b),
  getErrorMessage: () => 'Boom',
}));

const api = client as unknown as { get: jest.Mock; patch: jest.Mock; delete: jest.Mock };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function n(id: number, over: Record<string, unknown> = {}) {
  return {
    id,
    type: 'allocation_created',
    title: `Title ${id}`,
    body: 'Body',
    entityType: 'allocation',
    entityId: '7',
    screen: '/teacher-student/7',
    read: false,
    readAt: null,
    createdAt: new Date().toISOString(),
    ...over,
  };
}

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={qc}><NotificationCenterScreen /></QueryClientProvider>
    </SafeAreaProvider>,
  );
}

describe('notificationCenterScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    api.patch.mockClear();
    useAuthStore.setState({ status: 'signIn', user: { id: 1, email: 'a@b.c', role: 'teacher' } as any });
  });

  it('shows the empty state', async () => {
    api.get.mockResolvedValue({ data: { data: { notifications: [], page: 1, limit: 20, totalDocs: 0, totalPages: 0, hasNextPage: false } } });
    renderScreen();
    expect(await screen.findByText('No notifications yet')).toBeTruthy();
  });

  it('shows an error state', async () => {
    api.get.mockRejectedValue(new Error('x'));
    renderScreen();
    expect(await screen.findByText('Boom')).toBeTruthy();
  });

  it('lists notifications with an unread indicator, marks one read and navigates on tap', async () => {
    api.get.mockResolvedValue({ data: { data: { notifications: [n(1), n(2, { read: true })], page: 1, limit: 20, totalDocs: 2, totalPages: 1, hasNextPage: false } } });
    renderScreen();
    expect(await screen.findByText('Title 1')).toBeTruthy();
    expect(screen.getAllByTestId('unread-dot')).toHaveLength(1);
    fireEvent.press(screen.getByText('Title 1'));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/notifications/1/read'));
    expect(mockPush).toHaveBeenCalledWith('/teacher-student/7');
  });

  it('clears all notifications after confirming', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find(b => b.style === 'destructive')?.onPress?.();
    });
    api.get.mockResolvedValue({ data: { data: { notifications: [n(1)], page: 1, limit: 20, totalDocs: 1, totalPages: 1, hasNextPage: false } } });
    renderScreen();
    fireEvent.press(await screen.findByText('Clear all'));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/api/notifications'));
    alert.mockRestore();
  });
});

describe('timeAgo', () => {
  it('formats relative times', () => {
    const now = Date.parse('2026-01-10T12:00:00Z');
    expect(timeAgo('2026-01-10T11:59:50Z', now)).toBe('Just now');
    expect(timeAgo('2026-01-10T11:30:00Z', now)).toBe('30m ago');
    expect(timeAgo('2026-01-10T09:00:00Z', now)).toBe('3h ago');
    expect(timeAgo('2026-01-08T12:00:00Z', now)).toBe('2d ago');
  });
});
