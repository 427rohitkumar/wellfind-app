import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ensureChannel, getFcmToken, requestPermission } from './push';

jest.mock('expo-device', () => ({ isDevice: true, modelName: 'Pixel Test' }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
}));

const N = Notifications as jest.Mocked<typeof Notifications>;

describe('permission', () => {
  it('does not prompt when already granted', async () => {
    N.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as any);
    expect(await requestPermission()).toBe('granted');
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('prompts once and reports granted', async () => {
    N.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as any);
    N.requestPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as any);
    expect(await requestPermission()).toBe('granted');
  });

  it('reports denied when the user blocked prompts, without asking again', async () => {
    N.requestPermissionsAsync.mockClear();
    N.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as any);
    expect(await requestPermission()).toBe('denied');
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('channel and token', () => {
  it('creates the high importance channel the backend sends to', async () => {
    Platform.OS = 'android';
    await ensureChannel();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('wellfind-default', expect.objectContaining({ importance: 4 }));
  });

  it('returns the native FCM token, or null when it cannot be read', async () => {
    N.getDevicePushTokenAsync.mockResolvedValueOnce({ type: 'android', data: 'fcm-token-123' });
    expect(await getFcmToken()).toBe('fcm-token-123');
    N.getDevicePushTokenAsync.mockRejectedValueOnce(new Error('FIS_AUTH_ERROR'));
    expect(await getFcmToken()).toBeNull();
  });
});

describe('emulator rule', () => {
  function load(isDevice: boolean, appEnv: string, os: string) {
    jest.resetModules();
    jest.doMock('expo-device', () => ({ isDevice }));
    jest.doMock('env', () => ({ __esModule: true, default: { EXPO_PUBLIC_APP_ENV: appEnv } }));
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    jest.doMock('expo-notifications', () => ({
      getDevicePushTokenAsync: jest.fn(async () => ({ type: 'android', data: 'emu-token' })),
    }));
    return require('./push') as typeof import('./push');
  }

  it('lets an Android emulator register in the development build', async () => {
    expect(await load(false, 'development', 'android').getFcmToken()).toBe('emu-token');
  });

  it('never registers an emulator in preview or production', async () => {
    expect(await load(false, 'preview', 'android').getFcmToken()).toBeNull();
    expect(await load(false, 'production', 'android').getFcmToken()).toBeNull();
  });

  it('never registers an iOS simulator', async () => {
    expect(await load(false, 'development', 'ios').getFcmToken()).toBeNull();
  });
});
