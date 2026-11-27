import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';
import * as React from 'react';

import { HeaderActions } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { client } from '@/lib/api/client';
import { unregisterDevice } from './device';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/lib/storage', () => ({ getItem: () => null, setItem: async () => undefined, removeItem: async () => undefined }));
jest.mock('./device', () => ({ unregisterDevice: jest.fn(async () => undefined), registerDevice: jest.fn() }));
jest.mock('@/lib/api/query-client', () => ({ clearAllCachedData: jest.fn(), queryClient: {} }));
jest.mock('@/lib/api/client', () => ({
  client: { get: jest.fn() },
  unwrap: (b: any) => (b && 'data' in b ? b.data : b),
}));

const api = client as unknown as { get: jest.Mock };

function renderBell() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><HeaderActions /></QueryClientProvider>);
}

describe('bell badge', () => {
  beforeEach(() => {
    useAuthStore.setState({ status: 'signIn', user: { id: 1, email: 'a@b.c', role: 'teacher' } as any, token: { access: 'tok' } });
  });

  it('shows the real unread count', async () => {
    api.get.mockResolvedValue({ data: { data: { count: 3 } } });
    renderBell();
    expect(await screen.findByText('3')).toBeTruthy();
  });

  it('caps large counts and hides the badge at zero', async () => {
    api.get.mockResolvedValue({ data: { data: { count: 250 } } });
    const view = renderBell();
    expect(await screen.findByText('99+')).toBeTruthy();
    view.unmount();
    api.get.mockResolvedValue({ data: { data: { count: 0 } } });
    renderBell();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByTestId('bell-badge')).toBeNull();
  });
});

describe('logout', () => {
  it('unregisters the device with the token that is being cleared', async () => {
    useAuthStore.setState({ status: 'signIn', user: { id: 1, email: 'a@b.c', role: 'teacher' } as any, token: { access: 'old-access' } });
    useAuthStore.getState().signOut();
    await waitFor(() => expect(unregisterDevice).toHaveBeenCalledWith('old-access'));
    expect(useAuthStore.getState().token).toBeNull();
  });
});
