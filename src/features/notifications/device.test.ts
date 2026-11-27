import { client } from '@/lib/api/client';
import { getStoredDevice, registerDevice, unregisterDevice } from './device';

const mockStore = new Map<string, string>();
jest.mock('@/lib/storage', () => ({
  getItem: (k: string) => (mockStore.has(k) ? JSON.parse(mockStore.get(k)!) : null),
  setItem: async (k: string, v: unknown) => { mockStore.set(k, JSON.stringify(v)); },
  removeItem: async (k: string) => { mockStore.delete(k); },
}));
jest.mock('expo-device', () => ({ isDevice: true, modelName: 'Pixel Test' }));
jest.mock('@/lib/api/client', () => ({
  client: { post: jest.fn(), delete: jest.fn() },
  unwrap: (b: any) => (b && 'data' in b ? b.data : b),
}));

const api = client as unknown as { post: jest.Mock; delete: jest.Mock };

describe('device registration', () => {
  beforeEach(() => {
    mockStore.clear();
    api.post.mockReset();
    api.delete.mockReset();
  });

  it('registers the token with the app environment and remembers the device id', async () => {
    api.post.mockResolvedValue({ data: { success: true, data: { id: 42 } } });
    await registerDevice('fcm-token-abc');
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe('/api/notifications/devices/register');
    expect(body).toMatchObject({ fcmToken: 'fcm-token-abc', environment: 'development', deviceName: 'Pixel Test' });
    expect(body).not.toHaveProperty('user');
    expect(getStoredDevice()).toEqual({ id: 42, token: 'fcm-token-abc' });
  });

  it('syncs a refreshed token by registering again', async () => {
    api.post.mockResolvedValueOnce({ data: { data: { id: 42 } } }).mockResolvedValueOnce({ data: { data: { id: 42 } } });
    await registerDevice('old-token-aaaaaaaaaaaaaaaaaaaa');
    await registerDevice('new-token-bbbbbbbbbbbbbbbbbbbb');
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(getStoredDevice()?.token).toBe('new-token-bbbbbbbbbbbbbbbbbbbb');
  });

  it('unregisters on logout with the old access token and clears local state', async () => {
    mockStore.set('push-device', JSON.stringify({ id: 7, token: 't' }));
    api.delete.mockResolvedValue({});
    await unregisterDevice('old-access');
    expect(api.delete).toHaveBeenCalledWith('/api/notifications/devices/7', { headers: { Authorization: 'Bearer old-access' } });
    expect(getStoredDevice()).toBeNull();
  });

  it('does nothing without a registered device and survives network errors', async () => {
    await unregisterDevice('x');
    expect(api.delete).not.toHaveBeenCalled();
    mockStore.set('push-device', JSON.stringify({ id: 8, token: 't' }));
    api.delete.mockRejectedValue(new Error('offline'));
    await expect(unregisterDevice('x')).resolves.toBeUndefined();
    expect(getStoredDevice()).toBeNull();
  });
});
