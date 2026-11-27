import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { client } from '@/lib/api/client';
import { DeleteAccountScreen } from './delete-account-screen';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: jest.fn(), push: jest.fn() }) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-flash-message', () => ({ __esModule: true, default: () => null, showMessage: jest.fn() }));
jest.mock('@/lib/storage', () => ({ getItem: () => null, setItem: async () => undefined, removeItem: async () => undefined }));
jest.mock('@/features/notifications/device', () => ({ unregisterDevice: jest.fn(async () => undefined), registerDevice: jest.fn() }));
jest.mock('@/lib/api/query-client', () => ({ clearAllCachedData: jest.fn(), queryClient: {} }));
jest.mock('@/lib/api/client', () => ({
  client: { post: jest.fn() },
  getErrorMessage: (e: any) => e?.response?.data?.message ?? 'Boom',
}));

const api = client as unknown as { post: jest.Mock };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={qc}><DeleteAccountScreen /></QueryClientProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: 'signIn', token: { access: 't', refresh: 'r' } as any, user: { id: 1, email: 'a@b.c', role: 'teacher' } as any });
});

describe('delete account screen', () => {
  it('stays disabled until the password and the word DELETE are entered', async () => {
    renderScreen();
    fireEvent.press(screen.getByText('Delete my account'));
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByPlaceholderText('Enter your password'), 'secret123');
    fireEvent.changeText(screen.getByPlaceholderText('DELETE'), 'delete');
    fireEvent.press(screen.getByText('Delete my account'));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('deletes the account, signs out and goes to login', async () => {
    api.post.mockResolvedValue({ data: { success: true } });
    renderScreen();
    fireEvent.changeText(screen.getByPlaceholderText('Enter your password'), 'secret123');
    fireEvent.changeText(screen.getByPlaceholderText('DELETE'), 'DELETE');
    fireEvent.press(screen.getByText('Delete my account'));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/account/delete', { password: 'secret123', confirm: 'DELETE' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    expect(useAuthStore.getState().status).toBe('signOut');
  });

  it('shows the server message and stays signed in when deletion is refused', async () => {
    api.post.mockRejectedValue({ response: { data: { message: 'You still have active or pending students.' } } });
    renderScreen();
    fireEvent.changeText(screen.getByPlaceholderText('Enter your password'), 'secret123');
    fireEvent.changeText(screen.getByPlaceholderText('DELETE'), 'DELETE');
    fireEvent.press(screen.getByText('Delete my account'));
    expect(await screen.findByText('You still have active or pending students.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signIn');
  });
});
